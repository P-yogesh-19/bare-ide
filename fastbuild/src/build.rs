use std::collections::HashMap;
use std::fs;
use std::path::{Path, PathBuf};
use std::process::Command as ProcessCommand;
use std::time::Instant;

use crate::libs;
use crate::protocol::{emit, BuildMode, Event};

pub struct WslCheckResult {
    pub available: bool,
    pub wsl2: bool,
    pub arduino_cli_in_wsl: bool,
    pub ccache_in_wsl: bool,
    pub message: String,
}

pub fn check_wsl() -> WslCheckResult {
    if !cfg!(target_os = "windows") {
        return WslCheckResult {
            available: false,
            wsl2: false,
            arduino_cli_in_wsl: false,
            ccache_in_wsl: false,
            message: "Not on Windows; native Linux/macOS compiler will be used.".into(),
        };
    }

    let status_out = ProcessCommand::new("wsl").arg("--status").output();
    let available = matches!(&status_out, Ok(o) if o.status.success());
    if !available {
        return WslCheckResult {
            available: false,
            wsl2: false,
            arduino_cli_in_wsl: false,
            ccache_in_wsl: false,
            message: "WSL is not available or not enabled. Falling back to native Windows build.".into(),
        };
    }

    let wsl2 = status_out
        .as_ref()
        .map(|o| {
            let txt = String::from_utf8_lossy(&o.stdout);
            txt.contains("2")
        })
        .unwrap_or(false);

    let cli_ok = ProcessCommand::new("wsl")
        .args(["-e", "sh", "-c", "export PATH=\"$HOME/.local/bin:$PATH\"; which arduino-cli >/dev/null 2>&1"])
        .output()
        .map(|o| o.status.success())
        .unwrap_or(false);

    let ccache_ok = ProcessCommand::new("wsl")
        .args(["-e", "which", "ccache"])
        .output()
        .map(|o| o.status.success())
        .unwrap_or(false);

    let msg = if cli_ok {
        format!(
            "WSL{} ready (arduino-cli: yes, ccache: {}).",
            if wsl2 { "2" } else { "" },
            if ccache_ok { "yes" } else { "no" }
        )
    } else {
        "WSL is installed, but `arduino-cli` was not found in WSL PATH. Falling back to native build.".into()
    };

    WslCheckResult {
        available,
        wsl2,
        arduino_cli_in_wsl: cli_ok,
        ccache_in_wsl: ccache_ok,
        message: msg,
    }
}

fn bare_ide_home() -> PathBuf {
    let home = std::env::var_os("USERPROFILE")
        .or_else(|| std::env::var_os("HOME"))
        .map(PathBuf::from)
        .unwrap_or_else(|| PathBuf::from("."));
    home.join(".bare-ide")
}

fn load_timings() -> HashMap<String, u64> {
    let path = bare_ide_home().join("timings.json");
    fs::read_to_string(path)
        .ok()
        .and_then(|s| serde_json::from_str(&s).ok())
        .unwrap_or_default()
}

fn save_timing(sketch_key: &str, duration_ms: u64) {
    let dir = bare_ide_home();
    let _ = fs::create_dir_all(&dir);
    let mut map = load_timings();
    map.insert(sketch_key.to_string(), duration_ms);
    if let Ok(json) = serde_json::to_string_pretty(&map) {
        let _ = fs::write(dir.join("timings.json"), json);
    }
}

fn sanitize_name(name: &str) -> String {
    name.chars()
        .map(|c| if c.is_ascii_alphanumeric() || c == '-' || c == '_' { c } else { '_' })
        .collect()
}

pub fn build_sketch(
    sketch: &str,
    fqbn: &str,
    mode: BuildMode,
    use_wsl: Option<bool>,
    auto_install_libs: bool,
) -> Event {
    let start = Instant::now();
    let sketch_path = Path::new(sketch);
    let sketch_name = sketch_path
        .file_name()
        .and_then(|s| s.to_str())
        .map(sanitize_name)
        .unwrap_or_else(|| "sketch".into());

    let wsl_info = if use_wsl == Some(false) {
        None
    } else {
        let info = check_wsl();
        if info.available && info.arduino_cli_in_wsl {
            Some(info)
        } else {
            None
        }
    };

    if auto_install_libs {
        emit(&Event::Progress {
            stage: "libs".into(),
            message: "Scanning sketch includes for missing libraries...".into(),
        });
        let _ = libs::scan_and_resolve_with_target(sketch, None, true, wsl_info.is_some());
    }

    let prev_ms = load_timings().get(&sketch_name).copied();

    let (mut success, mut bin_path, mut build_path, used_wsl, mut used_ram_disk, mut error) =
        if let Some(ref wsl) = wsl_info {
            run_wsl_build(sketch_path, &sketch_name, fqbn, mode, wsl.ccache_in_wsl)
        } else {
            run_native_build(sketch_path, &sketch_name, fqbn, mode)
        };

    // Auto-install missing board platform/core and retry once
    if !success {
        if let Some(platform) = error.as_deref().and_then(extract_missing_platform) {
            emit(&Event::Progress {
                stage: "core-install".into(),
                message: format!(
                    "Platform '{platform}' not installed -> installing and retrying compile..."
                ),
            });
            if install_platform(&platform, used_wsl) {
                let retry = if let Some(ref wsl) = wsl_info {
                    run_wsl_build(sketch_path, &sketch_name, fqbn, mode, wsl.ccache_in_wsl)
                } else {
                    run_native_build(sketch_path, &sketch_name, fqbn, mode)
                };
                success = retry.0;
                bin_path = retry.1;
                build_path = retry.2;
                used_ram_disk = retry.4;
                error = retry.5;
            }
        }
    }

    // F2.8: If build failed due to missing header, auto-install and retry (up to 3 times for chained headers)
    if !success && auto_install_libs {
        let mut tried_headers = std::collections::HashSet::new();
        for _ in 0..3 {
            let Some(missing) = error.as_deref().and_then(extract_missing_header) else {
                break;
            };
            if !tried_headers.insert(missing.clone()) {
                break;
            }
            let Some(lib) = libs::resolve_single_header(&missing, None) else {
                break;
            };
            emit(&Event::Progress {
                stage: "lib-retry".into(),
                message: format!(
                    "Missing <{missing}> -> installing {} and retrying compile...",
                    lib.library_name
                ),
            });
            if !libs::install_library(&lib.library_name, used_wsl) {
                break;
            }
            let retry = if let Some(ref wsl) = wsl_info {
                run_wsl_build(sketch_path, &sketch_name, fqbn, mode, wsl.ccache_in_wsl)
            } else {
                run_native_build(sketch_path, &sketch_name, fqbn, mode)
            };
            success = retry.0;
            bin_path = retry.1;
            build_path = retry.2;
            used_ram_disk = retry.4;
            error = retry.5;
            if success {
                break;
            }
        }
    }

    let duration_ms = start.elapsed().as_millis() as u64;
    let delta_ms = prev_ms.map(|p| duration_ms as i64 - p as i64);
    if success {
        save_timing(&sketch_name, duration_ms);
    }

    Event::BuildResult {
        success,
        bin_path,
        build_path,
        duration_ms,
        delta_ms,
        used_wsl,
        used_ram_disk,
        error,
    }
}

fn extract_missing_header(err: &str) -> Option<String> {
    let re = regex::Regex::new(r"fatal error:\s*([^\s:]+):\s*No such file or directory").ok()?;
    re.captures(err).map(|c| c[1].to_string())
}

fn extract_missing_platform(err: &str) -> Option<String> {
    let re = regex::Regex::new(r"Platform '([A-Za-z0-9_.-]+:[A-Za-z0-9_.-]+)' not found").ok()?;
    re.captures(err).map(|c| c[1].to_string())
}

pub fn resolve_windows_arduino_cli() -> PathBuf {
    if let Ok(p) = std::env::var("BARE_ARDUINO_CLI_PATH") {
        let pb = PathBuf::from(p);
        if pb.exists() {
            return pb;
        }
    }
    if let Ok(exe) = std::env::current_exe() {
        if let Some(res_dir) = exe.parent() {
            let bundled = res_dir
                .join("app")
                .join("lib")
                .join("backend")
                .join("resources")
                .join("arduino-cli.exe");
            if bundled.exists() {
                return bundled;
            }
        }
    }
    PathBuf::from("arduino-cli")
}

fn run_arduino_cli(args: &[&str], use_wsl: bool) -> bool {
    if use_wsl {
        let joined = args
            .iter()
            .map(|a| format!("\"{a}\""))
            .collect::<Vec<_>>()
            .join(" ");
        let cmd = format!("export PATH=\"$HOME/.local/bin:$PATH\"; arduino-cli {joined}");
        ProcessCommand::new("wsl")
            .args(["-e", "sh", "-c", &cmd])
            .output()
            .map(|o| o.status.success())
            .unwrap_or(false)
    } else {
        ProcessCommand::new(resolve_windows_arduino_cli())
            .args(args)
            .output()
            .map(|o| o.status.success())
            .unwrap_or(false)
    }
}

fn install_platform(platform: &str, use_wsl: bool) -> bool {
    if !platform
        .chars()
        .all(|c| c.is_ascii_alphanumeric() || matches!(c, ':' | '-' | '_' | '.'))
    {
        return false;
    }
    if run_arduino_cli(&["core", "install", platform], use_wsl) {
        return true;
    }
    // Index may be missing or stale (e.g. fresh WSL arduino-cli); update and retry once.
    if run_arduino_cli(&["core", "update-index"], use_wsl) {
        return run_arduino_cli(&["core", "install", platform], use_wsl);
    }
    false
}

fn mode_build_properties(mode: BuildMode, use_ccache: bool) -> Vec<String> {
    let mut props = match mode {
        BuildMode::Fast => vec![
            "build.code_debug=0".to_string(),
            "compiler.optimization_flags=-Og".to_string(),
        ],
        BuildMode::Release => vec!["compiler.optimization_flags=-Os".to_string()],
    };
    if use_ccache {
        props.push("compiler.c.elf.extra_flags=".to_string());
    }
    props
}

fn wsl_has_ram_space() -> bool {
    let out = ProcessCommand::new("wsl")
        .args(["-e", "sh", "-c", "df -Pm /dev/shm | awk 'NR==2 {print $4}'"])
        .output();
    if let Ok(o) = out {
        if o.status.success() {
            if let Ok(mb) = String::from_utf8_lossy(&o.stdout).trim().parse::<u64>() {
                return mb >= 512;
            }
        }
    }
    false
}

fn run_wsl_build(
    sketch_path: &Path,
    sketch_name: &str,
    fqbn: &str,
    mode: BuildMode,
    use_ccache: bool,
) -> (bool, Option<String>, String, bool, bool, Option<String>) {
    emit(&Event::Progress {
        stage: "wsl-sync".into(),
        message: "Syncing sketch into WSL filesystem...".into(),
    });

    let wsl_sketch_dir = format!("$HOME/bare-ide-sketches/{sketch_name}");
    let use_ram = wsl_has_ram_space();
    let wsl_build_dir = if use_ram {
        format!("/dev/shm/build_{sketch_name}")
    } else {
        format!("$HOME/bare-ide-builds/{sketch_name}")
    };

    let win_path_str = sketch_path.to_string_lossy().replace('\\', "/");
    let sync_cmd = format!(
        "mkdir -p {wsl_sketch_dir} {wsl_build_dir} && cp -rf \"$(wslpath '{win_path_str}')/.\" {wsl_sketch_dir}/"
    );
    let sync_out = ProcessCommand::new("wsl").args(["-e", "sh", "-c", &sync_cmd]).output();
    if let Err(e) = sync_out {
        return (false, None, wsl_build_dir, true, use_ram, Some(format!("WSL sync failed: {e}")));
    }

    emit(&Event::Progress {
        stage: "compile".into(),
        message: format!(
            "Compiling in WSL ({} mode, {})...",
            if mode == BuildMode::Fast { "Fast -Og" } else { "Release -Os" },
            if use_ram { "/dev/shm RAM" } else { "disk cache" }
        ),
    });

    let out_dir = bare_ide_home().join("out").join(sketch_name);
    let _ = fs::create_dir_all(&out_dir);
    let win_out_str = out_dir.to_string_lossy().replace('\\', "/");

    let mut prop_flags = String::new();
    for p in mode_build_properties(mode, use_ccache) {
        prop_flags.push_str(&format!(" --build-property \"{p}\""));
    }

    let win_libs_flag = libs::windows_user_libraries_dir()
        .filter(|p| p.exists())
        .map(|p| {
            let s = p.to_string_lossy().replace('\\', "/");
            format!(" --libraries \"$(wslpath '{s}')\"")
        })
        .unwrap_or_default();

    let compile_cmd = format!(
        "export PATH=\"$HOME/.local/bin:$PATH\"; arduino-cli compile --fqbn \"{fqbn}\" --build-path {wsl_build_dir} --jobs 0{prop_flags}{win_libs_flag} --output-dir \"$(wslpath '{win_out_str}')\" {wsl_sketch_dir}"
    );

    match ProcessCommand::new("wsl").args(["-e", "sh", "-c", &compile_cmd]).output() {
        Ok(o) if o.status.success() => {
            let bin = find_bin_in_dir(&out_dir);
            (true, bin, wsl_build_dir, true, use_ram, None)
        }
        Ok(o) => {
            let stderr = String::from_utf8_lossy(&o.stderr).to_string();
            let stdout = String::from_utf8_lossy(&o.stdout).to_string();
            let err = if stderr.trim().is_empty() { stdout } else { stderr };
            (false, None, wsl_build_dir, true, use_ram, Some(err))
        }
        Err(e) => (false, None, wsl_build_dir, true, use_ram, Some(e.to_string())),
    }
}

fn run_native_build(
    sketch_path: &Path,
    sketch_name: &str,
    fqbn: &str,
    mode: BuildMode,
) -> (bool, Option<String>, String, bool, bool, Option<String>) {
    let build_dir = bare_ide_home().join("build").join(sketch_name);
    let out_dir = bare_ide_home().join("out").join(sketch_name);
    let _ = fs::create_dir_all(&build_dir);
    let _ = fs::create_dir_all(&out_dir);
    let build_str = build_dir.to_string_lossy().to_string();

    emit(&Event::Progress {
        stage: "compile".into(),
        message: format!(
            "Compiling natively with persistent cache ({})...",
            if mode == BuildMode::Fast { "Fast -Og" } else { "Release -Os" }
        ),
    });

    let mut cmd = ProcessCommand::new(resolve_windows_arduino_cli());
    cmd.arg("compile")
        .arg("--fqbn")
        .arg(fqbn)
        .arg("--build-path")
        .arg(&build_dir)
        .arg("--jobs")
        .arg("0")
        .arg("--output-dir")
        .arg(&out_dir);

    for prop in mode_build_properties(mode, false) {
        cmd.arg("--build-property").arg(prop);
    }
    cmd.arg(sketch_path);

    match cmd.output() {
        Ok(o) if o.status.success() => {
            let bin = find_bin_in_dir(&out_dir);
            (true, bin, build_str, false, false, None)
        }
        Ok(o) => {
            let stderr = String::from_utf8_lossy(&o.stderr).to_string();
            let stdout = String::from_utf8_lossy(&o.stdout).to_string();
            let err = if stderr.trim().is_empty() { stdout } else { stderr };
            (false, None, build_str, false, false, Some(err))
        }
        Err(e) => (
            false,
            None,
            build_str,
            false,
            false,
            Some(format!("Failed to launch arduino-cli: {e}")),
        ),
    }
}

fn find_bin_in_dir(dir: &Path) -> Option<String> {
    let entries = fs::read_dir(dir).ok()?;
    for entry in entries.flatten() {
        let p = entry.path();
        if p.extension().and_then(|e| e.to_str()) == Some("bin")
            && !p.to_string_lossy().ends_with(".bootloader.bin")
            && !p.to_string_lossy().ends_with(".partitions.bin")
        {
            return Some(p.to_string_lossy().to_string());
        }
    }
    None
}

pub fn upload_sketch(sketch: &str, fqbn: &str, port: &str, bin_path: Option<&str>) -> Event {
    emit(&Event::Progress {
        stage: "upload".into(),
        message: format!("Uploading to {port} from host..."),
    });

    let mut cmd = ProcessCommand::new(resolve_windows_arduino_cli());
    cmd.arg("upload").arg("--fqbn").arg(fqbn).arg("-p").arg(port);

    if let Some(bin) = bin_path {
        if let Some(parent) = Path::new(bin).parent() {
            cmd.arg("--input-dir").arg(parent);
        } else {
            cmd.arg("--input-file").arg(bin);
        }
    } else {
        cmd.arg(sketch);
    }

    match cmd.output() {
        Ok(o) if o.status.success() => Event::Progress {
            stage: "upload-done".into(),
            message: format!("Upload to {port} succeeded."),
        },
        Ok(o) => Event::Error {
            message: format!(
                "Upload failed: {}",
                String::from_utf8_lossy(&o.stderr).trim()
            ),
        },
        Err(e) => Event::Error {
            message: format!("Failed to run arduino-cli upload: {e}"),
        },
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn fast_mode_properties_include_debug_zero_and_og() {
        let props = mode_build_properties(BuildMode::Fast, false);
        assert!(props.contains(&"build.code_debug=0".to_string()));
        assert!(props.contains(&"compiler.optimization_flags=-Og".to_string()));
    }

    #[test]
    fn release_mode_properties_include_os() {
        let props = mode_build_properties(BuildMode::Release, true);
        assert!(props.contains(&"compiler.optimization_flags=-Os".to_string()));
    }

    #[test]
    fn sanitize_name_replaces_spaces() {
        assert_eq!(sanitize_name("my sketch!"), "my_sketch_");
    }

    #[test]
    fn extracts_missing_platform_from_cli_error() {
        let err = "Error during build: Platform 'arduino:avr' not found: platform not installed\nTry running `arduino-cli core install arduino:avr`";
        assert_eq!(extract_missing_platform(err).as_deref(), Some("arduino:avr"));
    }

    #[test]
    fn extract_missing_platform_ignores_unrelated_errors() {
        assert_eq!(extract_missing_platform("fatal error: Foo.h: No such file or directory"), None);
    }
}

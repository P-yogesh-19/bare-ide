use std::collections::HashSet;
use std::fs;
use std::path::{Path, PathBuf};
use std::process::Command as ProcessCommand;

use regex::Regex;
use serde::Deserialize;

use crate::protocol::{emit, Event, ResolvedLib};

/// Core and standard C/C++ headers that should never be looked up in library_index.json.
const CORE_HEADERS: &[&str] = &[
    "Arduino.h",
    "WiFi.h",
    "WiFiClient.h",
    "WiFiServer.h",
    "WiFiUdp.h",
    "Wire.h",
    "SPI.h",
    "FS.h",
    "SPIFFS.h",
    "LittleFS.h",
    "SD.h",
    "SD_MMC.h",
    "EEPROM.h",
    "Preferences.h",
    "WebServer.h",
    "HTTPClient.h",
    "Update.h",
    "Ticker.h",
    "ArduinoOTA.h",
    "ESPmDNS.h",
    "AsyncUDP.h",
    "BLEDevice.h",
    "BLEServer.h",
    "BLEUtils.h",
    "BluetoothSerial.h",
    "Servo.h",
    "SoftwareSerial.h",
    "stdio.h",
    "stdlib.h",
    "stdint.h",
    "stdbool.h",
    "string.h",
    "math.h",
    "time.h",
    "vector",
    "string",
    "map",
    "functional",
    "memory",
    "algorithm",
];

#[derive(Debug, Deserialize)]
struct LibraryIndex {
    libraries: Vec<LibraryEntry>,
}

#[derive(Debug, Deserialize)]
struct LibraryEntry {
    name: String,
    version: Option<String>,
    #[serde(rename = "providesIncludes")]
    provides_includes: Option<Vec<String>>,
}

/// Recursively collect Arduino/C++ source files up to `max_depth`.
pub fn collect_source_files(dir: &Path, max_depth: usize) -> Vec<PathBuf> {
    let mut out = Vec::new();
    collect_recursive(dir, 0, max_depth, &mut out);
    out
}

fn collect_recursive(dir: &Path, depth: usize, max_depth: usize, out: &mut Vec<PathBuf>) {
    if depth > max_depth {
        return;
    }
    let Ok(entries) = fs::read_dir(dir) else {
        return;
    };
    for entry in entries.flatten() {
        let path = entry.path();
        if path.is_dir() {
            collect_recursive(&path, depth + 1, max_depth, out);
        } else if path.is_file() {
            let ext = path.extension().and_then(|e| e.to_str()).unwrap_or("");
            if matches!(ext, "ino" | "cpp" | "c" | "h" | "hpp") {
                out.push(path);
            }
        }
    }
}

pub fn scan_includes(sketch_dir: &str) -> Vec<String> {
    let re = Regex::new(r#"#\s*include\s*<([^>]+)>"#).expect("valid include regex");
    let mut seen = HashSet::new();
    let mut includes = Vec::new();

    for path in collect_source_files(Path::new(sketch_dir), 3) {
        if let Ok(content) = fs::read_to_string(&path) {
            for cap in re.captures_iter(&content) {
                let header = cap[1].trim().to_string();
                if is_core_or_system_header(&header) {
                    continue;
                }
                if seen.insert(header.clone()) {
                    includes.push(header);
                }
            }
        }
    }

    includes
}

fn is_core_or_system_header(header: &str) -> bool {
    if CORE_HEADERS.contains(&header) {
        return true;
    }
    header.starts_with("esp_")
        || header.starts_with("freertos/")
        || header.starts_with("driver/")
        || header.starts_with("sys/")
        || header.starts_with("lwip/")
}

pub fn default_library_index_path() -> Option<PathBuf> {
    if cfg!(target_os = "windows") {
        std::env::var_os("LOCALAPPDATA")
            .map(PathBuf::from)
            .map(|p| p.join("Arduino15").join("library_index.json"))
    } else {
        std::env::var_os("HOME")
            .map(PathBuf::from)
            .map(|p| p.join(".arduino15").join("library_index.json"))
    }
}

pub fn resolve_from_index(includes: &[String], index_json: &str) -> (Vec<ResolvedLib>, Vec<String>) {
    let parsed: LibraryIndex = match serde_json::from_str(index_json) {
        Ok(idx) => idx,
        Err(_) => return (Vec::new(), includes.to_vec()),
    };

    let mut resolved = Vec::new();
    let mut unresolved = Vec::new();

    for header in includes {
        // Pick the last (typically newest) matching entry in library_index.json
        let found = parsed.libraries.iter().rev().find(|lib| {
            lib.provides_includes
                .as_ref()
                .map(|list| list.iter().any(|h| h == header))
                .unwrap_or(false)
        });

        if let Some(lib) = found {
            resolved.push(ResolvedLib {
                header: header.clone(),
                library_name: lib.name.clone(),
                version: lib.version.clone(),
                installed: false,
            });
        } else {
            unresolved.push(header.clone());
        }
    }

    (resolved, unresolved)
}

pub fn install_library(lib_name: &str, use_wsl: bool) -> bool {
    if use_wsl {
        let cmd = format!(
            "export PATH=\"$HOME/.local/bin:$PATH\"; arduino-cli lib install \"{lib_name}\""
        );
        ProcessCommand::new("wsl")
            .args(["-e", "sh", "-c", &cmd])
            .output()
            .map(|o| o.status.success())
            .unwrap_or(false)
    } else {
        ProcessCommand::new("arduino-cli")
            .args(["lib", "install", lib_name])
            .output()
            .map(|o| o.status.success())
            .unwrap_or(false)
    }
}

pub fn resolve_single_header(header: &str, index_path: Option<&str>) -> Option<ResolvedLib> {
    let idx_path = index_path
        .map(PathBuf::from)
        .or_else(default_library_index_path)?;
    let json = fs::read_to_string(idx_path).ok()?;
    let (resolved, _) = resolve_from_index(&[header.to_string()], &json);
    resolved.into_iter().next()
}

pub fn scan_and_resolve(sketch_dir: &str, index_path: Option<&str>, install: bool) -> Event {
    scan_and_resolve_with_target(sketch_dir, index_path, install, false)
}

pub fn scan_and_resolve_with_target(
    sketch_dir: &str,
    index_path: Option<&str>,
    install: bool,
    use_wsl: bool,
) -> Event {
    let includes = scan_includes(sketch_dir);
    let idx_path = index_path
        .map(PathBuf::from)
        .or_else(default_library_index_path);

    let (mut resolved, unresolved) = match idx_path.and_then(|p| fs::read_to_string(p).ok()) {
        Some(json) => resolve_from_index(&includes, &json),
        None => (Vec::new(), includes.clone()),
    };

    if install {
        for lib in &mut resolved {
            emit(&Event::Progress {
                stage: "lib-install".into(),
                message: format!("Installing library {} for <{}>...", lib.library_name, lib.header),
            });
            lib.installed = install_library(&lib.library_name, use_wsl);
        }
        let lock_path = Path::new(sketch_dir).join("bare-ide.lock.json");
        if let Ok(lock_json) = serde_json::to_string_pretty(&resolved) {
            let _ = fs::write(lock_path, lock_json);
        }
    }

    Event::LibsResult {
        includes,
        resolved,
        unresolved,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn resolves_library_from_index_json() {
        let index = r#"{
          "libraries": [
            { "name": "ArduinoJson", "version": "6.21.5", "providesIncludes": ["ArduinoJson.h"] },
            { "name": "ArduinoJson", "version": "7.2.0", "providesIncludes": ["ArduinoJson.h"] },
            { "name": "TFT_eSPI", "version": "2.5.43", "providesIncludes": ["TFT_eSPI.h"] }
          ]
        }"#;

        let includes = vec!["ArduinoJson.h".to_string(), "UnknownLib.h".to_string()];
        let (resolved, unresolved) = resolve_from_index(&includes, index);
        assert_eq!(resolved.len(), 1);
        assert_eq!(resolved[0].library_name, "ArduinoJson");
        assert_eq!(resolved[0].version.as_deref(), Some("7.2.0"));
        assert_eq!(unresolved, vec!["UnknownLib.h"]);
    }

    #[test]
    fn core_headers_are_skipped() {
        assert!(is_core_or_system_header("Arduino.h"));
        assert!(is_core_or_system_header("WiFi.h"));
        assert!(is_core_or_system_header("esp_wifi.h"));
        assert!(!is_core_or_system_header("ArduinoJson.h"));
    }
}

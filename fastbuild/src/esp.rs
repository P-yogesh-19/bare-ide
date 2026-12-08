use std::fs;
use std::path::{Path, PathBuf};
use std::process::Command as ProcessCommand;

use crate::protocol::{EspPartition, Event};

pub fn find_esptool() -> Option<PathBuf> {
    if let Some(local) = std::env::var_os("LOCALAPPDATA") {
        let base = PathBuf::from(local)
            .join("Arduino15")
            .join("packages")
            .join("esp32")
            .join("tools")
            .join("esptool_py");
        if let Ok(entries) = fs::read_dir(base) {
            let mut dirs: Vec<PathBuf> = entries.flatten().map(|e| e.path()).collect();
            dirs.sort();
            for d in dirs.into_iter().rev() {
                let exe = d.join("esptool.exe");
                if exe.exists() {
                    return Some(exe);
                }
            }
        }
    }
    Some(PathBuf::from("esptool"))
}

fn run_esptool(args: &[&str]) -> Result<String, String> {
    let exe = find_esptool().ok_or_else(|| "esptool.exe not found".to_string())?;
    let out = ProcessCommand::new(&exe)
        .args(args)
        .output()
        .map_err(|e| format!("Failed to run {}: {e}", exe.display()))?;
    let stdout = String::from_utf8_lossy(&out.stdout).to_string();
    let stderr = String::from_utf8_lossy(&out.stderr).to_string();
    if out.status.success() {
        Ok(stdout)
    } else {
        Err(if stderr.trim().is_empty() { stdout } else { stderr })
    }
}

pub fn device_info(port: &str) -> Event {
    match run_esptool(&["--port", port, "flash-id"]) {
        Ok(out) => {
            let mut chip = None;
            let mut mac = None;
            let mut flash_size = None;
            let mut crystal = None;
            for line in out.lines() {
                let t = line.trim();
                if let Some(v) = t.strip_prefix("Chip is ") {
                    chip = Some(v.to_string());
                } else if let Some(v) = t.strip_prefix("MAC:") {
                    mac = Some(v.trim().to_string());
                } else if let Some(v) = t.strip_prefix("Detected flash size:") {
                    flash_size = Some(v.trim().to_string());
                } else if let Some(v) = t.strip_prefix("Crystal is ") {
                    crystal = Some(v.trim().to_string());
                }
            }
            Event::EspInfo {
                port: port.to_string(),
                chip,
                mac,
                flash_size,
                crystal,
                raw: out,
            }
        }
        Err(e) => Event::Error { message: e },
    }
}

pub fn erase_flash(port: &str) -> Event {
    match run_esptool(&["--port", port, "erase-flash"]) {
        Ok(out) => Event::Progress {
            stage: "esp-erase".into(),
            message: format!("Flash erased on {port}.\n{out}"),
        },
        Err(e) => Event::Error { message: e },
    }
}

pub fn backup_flash(port: &str, out_file: &str, size: &str) -> Event {
    match run_esptool(&["--port", port, "--baud", "921600", "read-flash", "0x0", size, out_file]) {
        Ok(_) => Event::Progress {
            stage: "esp-backup".into(),
            message: format!("Saved {size} flash backup from {port} to {out_file}."),
        },
        Err(e) => Event::Error { message: e },
    }
}

pub fn flash_bin(port: &str, bin_file: &str, offset: &str) -> Event {
    match run_esptool(&["--port", port, "--baud", "921600", "write-flash", offset, bin_file]) {
        Ok(out) => Event::Progress {
            stage: "esp-flash".into(),
            message: format!("Flashed {bin_file} at {offset} on {port}.\n{out}"),
        },
        Err(e) => Event::Error { message: e },
    }
}

/// Parse standard ESP32 binary partition table entries (32 bytes each, magic 0xAA50).
pub fn parse_partition_table(bytes: &[u8]) -> Vec<EspPartition> {
    let mut parts = Vec::new();
    for chunk in bytes.chunks_exact(32) {
        if chunk[0] != 0xAA || chunk[1] != 0x50 {
            break;
        }
        let ptype = chunk[2];
        let subtype = chunk[3];
        let offset = u32::from_le_bytes([chunk[4], chunk[5], chunk[6], chunk[7]]);
        let size = u32::from_le_bytes([chunk[8], chunk[9], chunk[10], chunk[11]]);
        let name_bytes = &chunk[12..28];
        let end = name_bytes.iter().position(|&b| b == 0).unwrap_or(16);
        let name = String::from_utf8_lossy(&name_bytes[..end]).to_string();
        parts.push(EspPartition {
            name,
            ptype: match ptype {
                0x00 => "app".into(),
                0x01 => "data".into(),
                other => format!("0x{other:02X}"),
            },
            subtype: format!("0x{subtype:02X}"),
            offset: format!("0x{offset:X}"),
            size_kb: size / 1024,
        });
    }
    parts
}

pub fn read_partitions(port: &str) -> Event {
    let tmp = std::env::temp_dir().join("bare_ide_partitions.bin");
    let tmp_str = tmp.to_string_lossy().to_string();
    match run_esptool(&["--port", port, "read-flash", "0x8000", "0xC00", &tmp_str]) {
        Ok(_) => {
            let bytes = fs::read(&tmp).unwrap_or_default();
            let _ = fs::remove_file(&tmp);
            let partitions = parse_partition_table(&bytes);
            Event::EspPartitions {
                port: port.to_string(),
                partitions,
            }
        }
        Err(e) => Event::Error { message: e },
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_esp32_partition_entry() {
        let mut entry = [0u8; 32];
        entry[0] = 0xAA;
        entry[1] = 0x50;
        entry[2] = 0x00; // app
        entry[3] = 0x00; // factory
        entry[4..8].copy_from_slice(&0x10000u32.to_le_bytes());
        entry[8..12].copy_from_slice(&0x300000u32.to_le_bytes());
        entry[12..16].copy_from_slice(b"app0");

        let parts = parse_partition_table(&entry);
        assert_eq!(parts.len(), 1);
        assert_eq!(parts[0].name, "app0");
        assert_eq!(parts[0].ptype, "app");
        assert_eq!(parts[0].offset, "0x10000");
        assert_eq!(parts[0].size_kb, 3072);
    }
}

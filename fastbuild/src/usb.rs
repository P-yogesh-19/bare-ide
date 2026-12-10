use std::path::Path;
use std::process::Command as ProcessCommand;

use serde::Deserialize;

use crate::protocol::{Event, UsbDeviceStatus};

struct KnownUsbChip {
    vid: &'static str,
    pid: Option<&'static str>,
    chip: &'static str,
    inf_name: Option<&'static str>,
}

const KNOWN_CHIPS: &[KnownUsbChip] = &[
    KnownUsbChip {
        vid: "1A86",
        pid: Some("7523"),
        chip: "CH340",
        inf_name: Some("CH341SER.INF"),
    },
    KnownUsbChip {
        vid: "10C4",
        pid: Some("EA60"),
        chip: "CP2102",
        inf_name: Some("silabser.inf"),
    },
    KnownUsbChip {
        vid: "0403",
        pid: Some("6001"),
        chip: "FTDI",
        inf_name: Some("ftdibus.inf"),
    },
    KnownUsbChip {
        vid: "303A",
        pid: None,
        chip: "ESP32 Native USB",
        inf_name: None,
    },
];

#[derive(Debug, Deserialize)]
struct PnpEntry {
    #[serde(rename = "InstanceId")]
    instance_id: Option<String>,
    #[serde(rename = "FriendlyName")]
    friendly_name: Option<String>,
    #[serde(rename = "Status")]
    status: Option<String>,
    #[serde(rename = "Class")]
    class: Option<String>,
}

pub fn match_chip(instance_id: &str) -> Option<(&'static str, &'static str, &'static str, Option<&'static str>)> {
    let upper = instance_id.to_ascii_uppercase();
    for known in KNOWN_CHIPS {
        let vid_tag = format!("VID_{}", known.vid);
        if !upper.contains(&vid_tag) {
            continue;
        }
        if let Some(pid) = known.pid {
            let pid_tag = format!("PID_{pid}");
            if !upper.contains(&pid_tag) {
                continue;
            }
            return Some((known.vid, pid, known.chip, known.inf_name));
        } else {
            return Some((known.vid, "*", known.chip, known.inf_name));
        }
    }
    None
}

pub fn check_and_install_drivers(install: bool, drivers_dir: Option<&str>) -> Event {
    if !cfg!(target_os = "windows") {
        return Event::DriverResult {
            devices: Vec::new(),
            wsl_note: Some(
                "On Linux, no USB-serial driver install is needed. Ensure your user is in the `dialout` group: sudo usermod -aG dialout $USER"
                    .to_string(),
            ),
        };
    }

    let ps_script = "Get-PnpDevice -PresentOnly | Where-Object { $_.InstanceId -match 'VID_' } | Select-Object InstanceId,FriendlyName,Status,Class | ConvertTo-Json -Compress";
    let output = ProcessCommand::new("powershell")
        .args(["-NoProfile", "-Command", ps_script])
        .output();

    let mut devices = Vec::new();
    if let Ok(o) = output {
        if o.status.success() {
            let raw = String::from_utf8_lossy(&o.stdout);
            let trimmed = raw.trim();
            let entries: Vec<PnpEntry> = if trimmed.starts_with('[') {
                serde_json::from_str(trimmed).unwrap_or_default()
            } else if trimmed.starts_with('{') {
                serde_json::from_str::<PnpEntry>(trimmed)
                    .map(|e| vec![e])
                    .unwrap_or_default()
            } else {
                Vec::new()
            };

            for entry in entries {
                let id = entry.instance_id.as_deref().unwrap_or("");
                if let Some((vid, pid, chip, inf_name)) = match_chip(id) {
                    let status_ok = entry.status.as_deref() == Some("OK");
                    let is_port = entry.class.as_deref() == Some("Ports");
                    let working = status_ok && (is_port || inf_name.is_none());
                    let mut driver_needed = !working && inf_name.is_some();
                    let mut msg = if working {
                        format!("{chip} driver is already working.")
                    } else if inf_name.is_none() {
                        format!("{chip} uses native Windows 10/11 USB drivers.")
                    } else {
                        format!("{chip} device detected without a working serial port driver.")
                    };

                    let mut installed_now = working;
                    if install && driver_needed {
                        if let (Some(dir), Some(inf)) = (drivers_dir, inf_name) {
                            let inf_path = Path::new(dir).join(inf);
                            if inf_path.exists() {
                                let pnp = ProcessCommand::new("pnputil")
                                    .args(["/add-driver", &inf_path.to_string_lossy(), "/install"])
                                    .output();
                                match pnp {
                                    Ok(r) if r.status.success() => {
                                        driver_needed = false;
                                        installed_now = true;
                                        msg = format!("Installed {chip} driver from {inf}.");
                                    }
                                    Ok(r) => {
                                        msg = format!(
                                            "pnputil failed (may require Administrator): {}",
                                            String::from_utf8_lossy(&r.stderr).trim()
                                        );
                                    }
                                    Err(e) => {
                                        msg = format!("Failed to launch pnputil: {e}");
                                    }
                                }
                            } else {
                                msg = format!("Bundled driver INF not found at {}", inf_path.display());
                            }
                        }
                    }

                    devices.push(UsbDeviceStatus {
                        vid: vid.to_string(),
                        pid: pid.to_string(),
                        chip: chip.to_string(),
                        driver_needed,
                        driver_installed: installed_now,
                        inf_name: inf_name.map(String::from),
                        port: entry.friendly_name,
                        message: msg,
                    });
                }
            }
        }
    }

    Event::DriverResult {
        devices,
        wsl_note: None,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn matches_ch340_cp2102_ftdi_and_esp_native() {
        assert_eq!(
            match_chip(r"USB\VID_1A86&PID_7523\5&1234"),
            Some(("1A86", "7523", "CH340", Some("CH341SER.INF")))
        );
        assert_eq!(
            match_chip(r"USB\VID_10C4&PID_EA60\0001"),
            Some(("10C4", "EA60", "CP2102", Some("silabser.inf")))
        );
        assert_eq!(
            match_chip(r"USB\VID_0403&PID_6001\A100"),
            Some(("0403", "6001", "FTDI", Some("ftdibus.inf")))
        );
        assert_eq!(
            match_chip(r"USB\VID_303A&PID_1001\0"),
            Some(("303A", "*", "ESP32 Native USB", None))
        );
    }
}

use serde::{Deserialize, Serialize};

/// Incoming JSON command from the Bare-IDE TypeScript extension over stdin or CLI args.
#[derive(Debug, Deserialize)]
#[serde(tag = "cmd", rename_all = "kebab-case")]
pub enum Command {
    Build {
        sketch: String,
        fqbn: String,
        #[serde(default = "default_mode")]
        mode: BuildMode,
        #[serde(default)]
        use_wsl: Option<bool>,
        #[serde(default)]
        auto_install_libs: bool,
    },
    Upload {
        sketch: String,
        fqbn: String,
        port: String,
        #[serde(default)]
        bin_path: Option<String>,
        #[allow(dead_code)]
        #[serde(default = "default_baud")]
        baud: u32,
    },
    ScanLibs {
        sketch: String,
        #[serde(default)]
        library_index_path: Option<String>,
        #[serde(default)]
        install: bool,
    },
    CheckDrivers {
        #[serde(default)]
        install: bool,
        #[serde(default)]
        drivers_dir: Option<String>,
    },
    Advise {
        sketch: String,
    },
    WslCheck,
    EspInfo {
        port: String,
    },
    EspPartitions {
        port: String,
    },
    EspErase {
        port: String,
    },
    EspBackup {
        port: String,
        out_file: String,
        #[serde(default = "default_backup_size")]
        size: String,
    },
    EspFlashBin {
        port: String,
        bin_file: String,
        #[serde(default = "default_flash_offset")]
        offset: String,
    },
}

fn default_backup_size() -> String {
    "0x400000".into()
}

fn default_flash_offset() -> String {
    "0x0".into()
}

#[derive(Debug, Clone, Copy, Deserialize, Serialize, PartialEq, Eq)]
#[serde(rename_all = "lowercase")]
pub enum BuildMode {
    Fast,
    Release,
}

fn default_mode() -> BuildMode {
    BuildMode::Fast
}

fn default_baud() -> u32 {
    921600
}

/// Outgoing JSON-line events streamed to stdout for Bare-IDE.
#[derive(Debug, Serialize)]
#[serde(tag = "event", rename_all = "kebab-case")]
pub enum Event {
    Progress {
        stage: String,
        message: String,
    },
    BuildResult {
        success: bool,
        bin_path: Option<String>,
        build_path: String,
        duration_ms: u64,
        delta_ms: Option<i64>,
        used_wsl: bool,
        used_ram_disk: bool,
        error: Option<String>,
    },
    LibsResult {
        includes: Vec<String>,
        resolved: Vec<ResolvedLib>,
        unresolved: Vec<String>,
    },
    DriverResult {
        devices: Vec<UsbDeviceStatus>,
        wsl_note: Option<String>,
    },
    AdvisorResult {
        warnings: Vec<AdvisorWarning>,
    },
    WslStatus {
        available: bool,
        wsl2: bool,
        arduino_cli_in_wsl: bool,
        ccache_in_wsl: bool,
        message: String,
    },
    EspInfo {
        port: String,
        chip: Option<String>,
        mac: Option<String>,
        flash_size: Option<String>,
        crystal: Option<String>,
        raw: String,
    },
    EspPartitions {
        port: String,
        partitions: Vec<EspPartition>,
    },
    Error {
        message: String,
    },
}

#[derive(Debug, Serialize, Clone)]
pub struct EspPartition {
    pub name: String,
    pub ptype: String,
    pub subtype: String,
    pub offset: String,
    pub size_kb: u32,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct ResolvedLib {
    pub header: String,
    pub library_name: String,
    pub version: Option<String>,
    pub installed: bool,
}

#[derive(Debug, Serialize, Clone)]
pub struct UsbDeviceStatus {
    pub vid: String,
    pub pid: String,
    pub chip: String,
    pub driver_needed: bool,
    pub driver_installed: bool,
    pub inf_name: Option<String>,
    pub port: Option<String>,
    pub message: String,
}

#[derive(Debug, Serialize, Clone, PartialEq, Eq)]
pub struct AdvisorWarning {
    pub code: String,
    pub severity: String,
    pub file: String,
    pub line: Option<usize>,
    pub message: String,
    pub suggestion: String,
}

pub fn emit(event: &Event) {
    if let Ok(line) = serde_json::to_string(event) {
        println!("{line}");
    }
}

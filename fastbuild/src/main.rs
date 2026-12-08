mod advisor;
mod build;
mod esp;
mod libs;
mod protocol;
mod usb;

use std::io::{self, BufRead};

use clap::{Parser, Subcommand};
use protocol::{emit, BuildMode, Command, Event};

#[derive(Parser)]
#[command(name = "fastbuild", version, about = "Bare-IDE fast build & tooling engine")]
struct Cli {
    /// Read JSON-line commands from stdin instead of CLI subcommands
    #[arg(long)]
    stdio: bool,

    #[command(subcommand)]
    command: Option<CliSubcommand>,
}

#[derive(Subcommand)]
enum CliSubcommand {
    Build {
        #[arg(long)]
        sketch: String,
        #[arg(long)]
        fqbn: String,
        #[arg(long, default_value = "fast")]
        mode: String,
        #[arg(long)]
        no_wsl: bool,
        #[arg(long)]
        auto_libs: bool,
    },
    Upload {
        #[arg(long)]
        sketch: String,
        #[arg(long)]
        fqbn: String,
        #[arg(long)]
        port: String,
        #[arg(long)]
        bin: Option<String>,
    },
    ScanLibs {
        #[arg(long)]
        sketch: String,
        #[arg(long)]
        index: Option<String>,
        #[arg(long)]
        install: bool,
    },
    CheckDrivers {
        #[arg(long)]
        install: bool,
        #[arg(long)]
        drivers_dir: Option<String>,
    },
    Advise {
        #[arg(long)]
        sketch: String,
    },
    WslCheck,
    EspInfo {
        #[arg(long)]
        port: String,
    },
    EspPartitions {
        #[arg(long)]
        port: String,
    },
    EspErase {
        #[arg(long)]
        port: String,
    },
    EspBackup {
        #[arg(long)]
        port: String,
        #[arg(long)]
        out: String,
        #[arg(long, default_value = "0x400000")]
        size: String,
    },
    EspFlashBin {
        #[arg(long)]
        port: String,
        #[arg(long)]
        bin: String,
        #[arg(long, default_value = "0x0")]
        offset: String,
    },
}

fn handle_command(cmd: Command) -> Event {
    match cmd {
        Command::Build {
            sketch,
            fqbn,
            mode,
            use_wsl,
            auto_install_libs,
        } => build::build_sketch(&sketch, &fqbn, mode, use_wsl, auto_install_libs),
        Command::Upload {
            sketch,
            fqbn,
            port,
            bin_path,
            baud: _,
        } => build::upload_sketch(&sketch, &fqbn, &port, bin_path.as_deref()),
        Command::ScanLibs {
            sketch,
            library_index_path,
            install,
        } => libs::scan_and_resolve(&sketch, library_index_path.as_deref(), install),
        Command::CheckDrivers {
            install,
            drivers_dir,
        } => usb::check_and_install_drivers(install, drivers_dir.as_deref()),
        Command::Advise { sketch } => advisor::analyze_sketch(&sketch),
        Command::WslCheck => {
            let res = build::check_wsl();
            Event::WslStatus {
                available: res.available,
                wsl2: res.wsl2,
                arduino_cli_in_wsl: res.arduino_cli_in_wsl,
                ccache_in_wsl: res.ccache_in_wsl,
                message: res.message,
            }
        }
        Command::EspInfo { port } => esp::device_info(&port),
        Command::EspPartitions { port } => esp::read_partitions(&port),
        Command::EspErase { port } => esp::erase_flash(&port),
        Command::EspBackup {
            port,
            out_file,
            size,
        } => esp::backup_flash(&port, &out_file, &size),
        Command::EspFlashBin {
            port,
            bin_file,
            offset,
        } => esp::flash_bin(&port, &bin_file, &offset),
    }
}

fn main() {
    let cli = Cli::parse();

    if cli.stdio || cli.command.is_none() {
        let stdin = io::stdin();
        for line in stdin.lock().lines().map_while(Result::ok) {
            let trimmed = line.trim();
            if trimmed.is_empty() {
                continue;
            }
            match serde_json::from_str::<Command>(trimmed) {
                Ok(cmd) => emit(&handle_command(cmd)),
                Err(e) => emit(&Event::Error {
                    message: format!("Invalid JSON command: {e}"),
                }),
            }
        }
        return;
    }

    if let Some(sub) = cli.command {
        let cmd = match sub {
            CliSubcommand::Build {
                sketch,
                fqbn,
                mode,
                no_wsl,
                auto_libs,
            } => Command::Build {
                sketch,
                fqbn,
                mode: if mode.eq_ignore_ascii_case("release") {
                    BuildMode::Release
                } else {
                    BuildMode::Fast
                },
                use_wsl: if no_wsl { Some(false) } else { None },
                auto_install_libs: auto_libs,
            },
            CliSubcommand::Upload {
                sketch,
                fqbn,
                port,
                bin,
            } => Command::Upload {
                sketch,
                fqbn,
                port,
                bin_path: bin,
                baud: 921600,
            },
            CliSubcommand::ScanLibs {
                sketch,
                index,
                install,
            } => Command::ScanLibs {
                sketch,
                library_index_path: index,
                install,
            },
            CliSubcommand::CheckDrivers {
                install,
                drivers_dir,
            } => Command::CheckDrivers {
                install,
                drivers_dir,
            },
            CliSubcommand::Advise { sketch } => Command::Advise { sketch },
            CliSubcommand::WslCheck => Command::WslCheck,
            CliSubcommand::EspInfo { port } => Command::EspInfo { port },
            CliSubcommand::EspPartitions { port } => Command::EspPartitions { port },
            CliSubcommand::EspErase { port } => Command::EspErase { port },
            CliSubcommand::EspBackup { port, out, size } => Command::EspBackup {
                port,
                out_file: out,
                size,
            },
            CliSubcommand::EspFlashBin { port, bin, offset } => Command::EspFlashBin {
                port,
                bin_file: bin,
                offset,
            },
        };
        emit(&handle_command(cmd));
    }
}

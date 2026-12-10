<p align="center">
  <img src="branding/logo-full.svg" alt="Bare-IDE Logo" height="84" />
</p>

<h1 align="center">Bare-IDE v1.0.0</h1>

<p align="center">
  <strong>An Engineering "Drawing Sheet" IDE for ESP32 &amp; Arduino</strong><br/>
  Fast WSL2 + <code>ccache</code> + RAM-disk compilation · Built-in ESPConnect Flash &amp; Partition Tools · 100% Arduino Core &amp; Library Compatible
</p>

<p align="center">
  <a href="https://github.com/P-yogesh-19/bare-ide/releases/download/v1.0.0/Bare-IDE-Setup-1.0.0.exe">
    <img src="https://img.shields.io/badge/Download-Bare--IDE--Setup--1.0.0.exe-b23a2e?style=for-the-badge&logo=windows" alt="Download Windows Installer" />
  </a>
  <a href="https://github.com/P-yogesh-19/bare-ide/releases/tag/v1.0.0">
    <img src="https://img.shields.io/badge/Release-v1.0.0-1f2a37?style=for-the-badge" alt="Release v1.0.0" />
  </a>
  <a href="LICENSE.txt">
    <img src="https://img.shields.io/badge/License-AGPL--3.0-3f6b4f?style=for-the-badge" alt="AGPL-3.0 License" />
  </a>
</p>

---

## Why We Built Bare-IDE (Project Agenda)

Arduino IDE 2.x is great for beginners, but embedded developers working daily with **ESP32** and large multi-file sketches run into three recurring bottlenecks on Windows:

1. **Slow Windows compilation:** Defender/NTFS file-system overhead and missing compiler caching make incremental ESP32 builds painfully slow.
2. **Scattered hardware tools:** Checking chip info, reading partition tables, backing up flash, erasing flash, and fixing CH340/CP210x USB drivers require jumping between separate CLI scripts and external tools.
3. **Visual clutter:** Soft gradients, rounded pills, and low-contrast UI chrome distract from the code.

**Bare-IDE** solves all three while keeping **100% compatibility** with every Arduino board package, library, and sketch workflow via the bundled `arduino-cli`.

---

## Bare-IDE vs. Original Arduino IDE 2.x

| Feature | Original Arduino IDE 2.x | Bare-IDE v1.0.0 |
| :--- | :--- | :--- |
| **Visual Design** | Teal rounded UI | **"Drawing Sheet"** flat engineering UI (Vellum Light & Night Sheet Dark, 0px corners, registration marks) |
| **ESP32 Compilation** | Native Windows toolchain only | **Rust `fastbuild` + WSL2 + `ccache` + `/dev/shm` RAM-disk** (falls back seamlessly to `arduino-cli` for all other boards) |
| **Build Mode Toggle** | Fixed optimization flags | One-click **Fast `-Og`** (rapid dev) / **Release `-Os`** (production size) toggle + status bar indicator |
| **ESPConnect Tools** | Not included (requires external `esptool`) | Built-in **Device Info**, **Read Partition Table**, **Backup Flash (`.bin`)**, and **Erase Flash** |
| **USB Driver Helper** | Manual Device Manager lookup | Built-in **Fix Port / USB Driver** check for CH340, CP210x, FTDI, and native ESP32 USB |
| **Sketch Lifecycle** | Main `.ino` tab cannot be closed | **Auto-opens a new sketch on launch** + **File → Close Sketch** & tab `×` buttons with Save prompt |
| **Board & Library Support** | All Arduino cores via Boards/Library Manager | **100% preserved** (AVR, ESP32, ESP8266, RP2040, STM32, SAMD, etc.) |
| **Auto-Update** | Prompts to overwrite with official Arduino IDE | **Disabled** so upstream Arduino releases never overwrite your Bare-IDE install |

---

## Download & Install (Windows 64-bit)

> [!IMPORTANT]
> **Do NOT click `<> Code → Download ZIP`** — that downloads raw source code, not the runnable app. Use **`Bare-IDE-Setup-1.0.0.exe`** below.

```mermaid
flowchart LR
    A["1. Download<br/>Bare-IDE-Setup-1.0.0.exe"] --> B["2. SmartScreen<br/>More info -> Run anyway"]
    B --> C["3. Click<br/>INSTALL BARE-IDE"]
    C --> D["4. Ready!<br/>Desktop Shortcut + WSL2 Option"]
```

### Method 1 — One-Click Windows Installer (Recommended)

1. **Download:** [**`Bare-IDE-Setup-1.0.0.exe`**](https://github.com/P-yogesh-19/bare-ide/releases/download/v1.0.0/Bare-IDE-Setup-1.0.0.exe) (~195 MB, all-in-one: includes `Bare-IDE.exe`, `arduino-cli`, `fastbuild.exe`, and `setup-wsl.sh`).
2. **Run the installer:** Double-click `Bare-IDE-Setup-1.0.0.exe`.
   - If **Windows Defender SmartScreen** says *"Windows protected your PC"*, click **`More info`** → **`Run anyway`** (the binary is self-published without a commercial CA certificate).
3. **Install:**
   - Choose your folder (defaults to `%LocalAppData%\Programs\Bare-IDE` — **no admin password required**).
   - Keep **Create Desktop shortcut**, **Launch Bare-IDE after installation**, and **Setup WSL2 + ccache Fast Build** checked (or uncheck WSL2 if you want offline-only install).
   - Click **`INSTALL BARE-IDE`**.

### Method 2 — Direct PowerShell Download & Verify

Open **PowerShell** and run:

```powershell
# Enable TLS 1.2 for Windows PowerShell 5.1 and download Bare-IDE-Setup-1.0.0.exe
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$out = "$env:USERPROFILE\Downloads\Bare-IDE-Setup-1.0.0.exe"
curl.exe -L -o $out "https://github.com/P-yogesh-19/bare-ide/releases/download/v1.0.0/Bare-IDE-Setup-1.0.0.exe"

# Verify SHA-256 checksum
(Get-FileHash $out -Algorithm SHA256).Hash -eq "EAAFF2E92F204EE74646A57F187A6614A8298390816A8111DDAE73821B358491"

# Launch the installer
Start-Process $out
```

### Method 3 — Portable ZIP (No Installer)

- Download [**`Bare-IDE-1.0.0-win.zip`**](https://github.com/P-yogesh-19/bare-ide/releases/download/v1.0.0/Bare-IDE-1.0.0-win.zip) from [Releases](https://github.com/P-yogesh-19/bare-ide/releases/tag/v1.0.0), extract anywhere, and run `Bare-IDE.exe`.

### Checksums (SHA-256)

| File | SHA-256 |
| :--- | :--- |
| `Bare-IDE-Setup-1.0.0.exe` | `EAAFF2E92F204EE74646A57F187A6614A8298390816A8111DDAE73821B358491` |

---

## Inside Bare-IDE

- **01 Build Engine:** `TOGGLE FAST -Og` / `TOGGLE RELEASE -Os`, `Check WSL2 + ccache`, `Fix Port / USB Driver`
- **02 ESP32 Serial Port:** Live port entry & connection indicator + quick refresh
- **03 ESPConnect Tools:** `Device Info`, `Read Partition Table`, `Backup Flash`, `Erase Flash`
- **04 Result Console:** Structured `[ok]` / `[warn]` / `[err]` hardware output
- **Shortcuts:** `Ctrl+R` Verify · `Ctrl+U` Upload · `Ctrl+S` Save · `Ctrl+Shift+M` Serial Monitor · `Ctrl+N` New Sketch · `Ctrl+W` Close

---

## Building From Source (Developers)

```bash
# 1. Install workspace dependencies
yarn install

# 2. Build Rust fastbuild engine (requires Rust toolchain)
cd fastbuild && cargo build --release && cd ..

# 3. Compile extensions & package Electron app
cd bare-extension && ../node_modules/.bin/tsc && cd ..
cd arduino-ide-extension && ../node_modules/.bin/tsc && cd ..
cd electron-app && yarn build
```

See [BUILDING.md](BUILDING.md) for full details.

---

## License

Built on [Arduino IDE 2.x](https://github.com/arduino/arduino-ide) (Eclipse Theia / Electron / `arduino-cli`). Licensed under **GNU AGPL-3.0-or-later** — see [LICENSE.txt](LICENSE.txt).

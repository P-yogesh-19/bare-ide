<p align="center">
  <img src="branding/generated/icon-512.png" alt="Bare-IDE Logo" height="96" />
</p>

<h1 align="center">Bare-IDE v1.1.0</h1>

<p align="center">
  <strong>An Engineering "Drawing Sheet" IDE for ESP32 &amp; Arduino</strong><br/>
  Offline Circuit Bench (1,268 Parts + Auto-Wire Bot) · Dual Compiler (Windows Arduino CLI + WSL2 Fastbuild) · Extensions Manager · Interactive Pinout &amp; Board Reference · ESPConnect Hardware Tools
</p>

<p align="center">
  <a href="https://p-yogesh-19.github.io/bare-ide-web/">
    <img src="https://img.shields.io/badge/Official_Website-p--yogesh--19.github.io-007a82?style=for-the-badge" alt="Official Bare-IDE Website" />
  </a>
  <a href="https://p-yogesh-19.github.io/bare-ide-web/downloads/Bare-IDE-Setup.exe">
    <img src="https://img.shields.io/badge/Setup_EXE-Bare--IDE--Setup.exe-b23a2e?style=for-the-badge&logo=windows" alt="Download Windows Setup EXE" />
  </a>
  <a href="https://p-yogesh-19.github.io/bare-ide-web/downloads/Bare-IDE-Setup-v1.1.0.zip">
    <img src="https://img.shields.io/badge/Setup_ZIP-Bare--IDE--Setup--v1.1.0.zip-1f2a37?style=for-the-badge&logo=windows" alt="Download Windows Setup ZIP" />
  </a>
  <a href="LICENSE.txt">
    <img src="https://img.shields.io/badge/License-AGPL--3.0-3f6b4f?style=for-the-badge" alt="AGPL-3.0 License" />
  </a>
</p>

---

## Screenshots

### Circuit Bench — Offline Circuit Design &amp; Simulation

<p align="center">
  <img src="docs/screenshots/bare-ide-circuit-bench.jpg" alt="Bare-IDE Circuit Bench Workspace" width="100%" />
</p>

| Auto-Wire Bot (AI JSON + Universal Prompt) | Live Arduino Uno R3 + LED Circuit | Extensions (Circuit Bench Installed) |
| :---: | :---: | :---: |
| <img src="docs/screenshots/bare-ide-auto-wire-bot.png" alt="Auto-Wire Bot Modal with Universal Prompt and Presets" width="320" /> | <img src="docs/screenshots/bare-ide-uno-led-sim.jpg" alt="Arduino Uno R3 with 220Ω Resistor and Red LED Simulation" width="320" /> | <img src="docs/screenshots/bare-ide-extensions-circuit-bench.png" alt="Bare-IDE Extensions showing Circuit Bench Installed" width="220" /> |

### Pinout Reference, Extensions &amp; Dual Compiler

<p align="center">
  <img src="docs/screenshots/bare-ide-pinout.jpg" alt="Bare-IDE Extensions, Editor, and Pinout & Board Reference Panel" width="100%" />
</p>

| Extensions Manager | Dual Compiler Switcher |
| :---: | :---: |
| <img src="docs/screenshots/bare-ide-extensions.png" alt="Bare-IDE Extensions Manager" width="420" /> | <img src="docs/screenshots/bare-ide-compiler-switch.png" alt="Bare-IDE Dual Compiler Switcher" width="420" /> |

<p align="center">
  <img src="docs/screenshots/bare-ide-editor.png" alt="Bare-IDE Main Sketch Editor" width="100%" />
</p>

---

## Download & Install (Windows 64-bit)

> [!IMPORTANT]
> **Do NOT click `<> Code → Download ZIP`** — that downloads raw source code, not the runnable app. Download from the [**v1.1.0 Release Page**](https://github.com/P-yogesh-19/bare-ide/releases/tag/v1.1.0) or use the direct links below.
> If a direct `releases/download` link is blocked by your network/ISP, open the [**Releases Page**](https://github.com/P-yogesh-19/bare-ide/releases/tag/v1.1.0) or run `gh release download v1.1.0 --repo P-yogesh-19/bare-ide`.

### Method 1 — One-Click Windows Setup Installer (`Bare-IDE-Setup.exe`) [Recommended]

1. **Download:** [**`Bare-IDE-Setup.exe`**](https://p-yogesh-19.github.io/bare-ide-web/downloads/Bare-IDE-Setup.exe) or [**`Bare-IDE-Setup-v1.1.0.zip`**](https://p-yogesh-19.github.io/bare-ide-web/downloads/Bare-IDE-Setup-v1.1.0.zip) from the [**Official Bare-IDE Website**](https://p-yogesh-19.github.io/bare-ide-web/) (works on all networks, automatically downloads, SHA-256 verifies, and extracts `Bare-IDE.exe`, `arduino-cli`, and `fastbuild.exe`).
2. **Run the installer:** Double-click `Bare-IDE-Setup.exe`.
   - If **Windows Defender SmartScreen** says *"Windows protected your PC"*, click **`More info`** → **`Run anyway`** (self-published binary without a commercial CA certificate).
3. **Install:**
   - Defaults to `%LocalAppData%\Programs\Bare-IDE` (**no admin password required**).
   - Keep **Create Desktop shortcut** and **Launch Bare-IDE after installation** checked.
   - Click **`INSTALL BARE-IDE`**.

### Method 2 — Offline All-in-One Installer / Portable ZIP (GitHub Releases)

- **Offline Setup EXE:** [**`Bare-IDE-Setup-1.1.0.exe`**](https://github.com/P-yogesh-19/bare-ide/releases/download/v1.1.0/Bare-IDE-Setup-1.1.0.exe) (~182.5 MB)
- **Portable ZIP (`Bare-IDE.exe`):** [**`Bare-IDE-1.1.0-win.zip`**](https://github.com/P-yogesh-19/bare-ide/releases/download/v1.1.0/Bare-IDE-1.1.0-win.zip) (~182.1 MB — extract anywhere and run `Bare-IDE.exe` directly).

### Method 3 — Direct PowerShell Download & SHA-256 Verify

```powershell
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$out = "$env:USERPROFILE\Downloads\Bare-IDE-Setup.exe"
curl.exe -L -o $out "https://raw.githubusercontent.com/P-yogesh-19/bare-ide/download/Bare-IDE-Setup.exe"

# Verify SHA-256 checksum
(Get-FileHash $out -Algorithm SHA256).Hash -eq "E46321B80FB87D791842CB26257C865F493AD87CE3B10C16257495F5DEE3122C"

# Launch the installer
Start-Process $out
```

### Checksums (SHA-256)

| File | Type | SHA-256 |
| :--- | :--- | :--- |
| [`Bare-IDE-Setup.exe`](https://raw.githubusercontent.com/P-yogesh-19/bare-ide/download/Bare-IDE-Setup.exe) | Direct Web Setup Installer (All Networks) | `E46321B80FB87D791842CB26257C865F493AD87CE3B10C16257495F5DEE3122C` |
| [`Bare-IDE-Setup-1.1.0.exe`](https://github.com/P-yogesh-19/bare-ide/releases/download/v1.1.0/Bare-IDE-Setup-1.1.0.exe) | Offline Windows Setup Installer | `2646C2C3FDAA196EE800E9CA5151FE99895AC2299798067706EFD0D6A0D5183F` |
| [`Bare-IDE-1.1.0-win.zip`](https://github.com/P-yogesh-19/bare-ide/releases/download/v1.1.0/Bare-IDE-1.1.0-win.zip) | Portable `Bare-IDE.exe` Archive | `71331DBBCD1E67A841F0FA2679FFB92D60D2247DAB0B1A620710F8C27E92A1BF` |

---

## Features Explained

### 0. Circuit Bench — Offline Circuit Designer &amp; Simulator
- Built right into Bare-IDE (click the waveform **Circuit Bench** icon in the left activity bar or open from **Extensions**):
  - **1,268 Components:** **236** simulated electronic parts, **99** microcontroller boards (Arduino, ESP32/ESP8266, RP2040/Pico, STM32 Blue/Black Pill, Nucleo, Discovery, Teensy &amp; more), and **2** live OLED displays (`SSD1306`, `SH1107`).
  - **Auto-Wire Bot &amp; Universal Prompt:** Click **Auto-Wire**, copy the dynamic **Universal Prompt** (covering all 319+ simulated parts &amp; libraries), ask ChatGPT / Gemini / Claude to design your circuit, paste its JSON reply back, and press **BUILD &amp; WIRE** — or pick from **13 built-in offline presets** (including `OLED Dino (Uno)`).
  - **Clean Front-View Ribbon Routing:** Automatic non-overlapping spacing with parallel orthogonal halo wires, solder dots, live pinout annotations, and editable **Wire Network Properties** (net name, color, node voltage/current).
  - **Live Displays, Motors &amp; Component Outputs:** Live `SSD1306` / `SH1107` / `16×2 I2C LCD` rendering, rotating `@wokwi/elements` `micro_servo` shaft &amp; horn, per-component live status pills, draggable/resizable **LIVE COMPONENTS** window, and **Component Specification Cards** in the inspector.
  - **Realistic Artwork:** Uses 13 exact 100%-pin-matched vector parts from [`@wokwi/elements`](https://github.com/wokwi/wokwi-elements) (MIT License) alongside custom real-proportion vector PCBs for all remaining boards and modules.

### 1. Dual Compiler Engine (Normal + Linux WSL2)
- Switch anytime from the bottom status bar (**`Compiler: Normal`** / **`Compiler: Linux (WSL)`**) or **File → Preferences → Compiler**:
  - **Normal (Windows Arduino CLI):** Uses the exact same `%LOCALAPPDATA%\Arduino15` cores and `Documents\Arduino\libraries` as the original Arduino IDE, with persistent per-sketch build caching.
  - **Linux (WSL Fastbuild):** Syncs your sketch to WSL2, compiles in `/dev/shm` RAM-disk with `ccache`, shares your Windows `Documents\Arduino\libraries`, and auto-installs missing board platforms and libraries.
- **Board-less Verify:** You can compile sketches even when no board is connected (`[NOT CONNECTED]`) or no board is selected (defaults to `arduino:avr:uno` for Verify), while **Upload** continues to require a connected board and port.

### 2. Bare-IDE Extensions Manager
- Built-in **Extensions** sidebar with search, custom SVG extension icons, install progress feedback, **Install / Disable / Enable / Uninstall / Open Panel** controls, and **About / Boards / Permissions** tabs.

### 3. Pinout & Board Reference Panel
- Side-by-side hardware reference for **Arduino Uno Rev3**, **Arduino Nano**, **Arduino Mega 2560**, **ESP32 DevKit V1**, and **ESP8266 NodeMCU**:
  - Toggle between **Pinout Diagram** (datasheet SVG) and **Board Photo** (realistic board view).
  - **Resizable & Zoomable:** `-` / `+` buttons, **50%–250%** zoom slider, **100% Fit** reset, and `Ctrl`/`Shift` + mouse wheel zoom.
  - **Filter & Search:** Filter by `All`, `Power`, `Digital`, `Analog`, `PWM`, or `I2C / SPI / UART`, search by pin/function/note, inspect MCU port & electrical notes, and copy the formatted pinout with **Copy Pinout**.

### 4. Full Error Popup with Copy
- On compilation or upload errors, Bare-IDE opens a scrollable **Error Details** modal showing the complete compiler/upload output with a one-click **Copy error messages** button.

### 5. ESPConnect Hardware Tools & USB Driver Helper
- **01 Build Engine:** Fast (`-Og`) / Release (`-Os`) toggle, `Check WSL2 + ccache`, `Fix Port / USB Driver` (CH340, CP210x, FTDI, native ESP32 USB).
- **02 ESP32 Serial Port:** Live port selector and status indicator.
- **03 ESPConnect Tools:** `Device Info` (chip, MAC, flash, crystal), `Read Partition Table`, `Backup Flash (.bin)`, and `Erase Flash`.

---

## Building From Source (Developers)

```bash
# 1. Install workspace dependencies
yarn install

# 2. Build Rust fastbuild engine (requires Rust toolchain)
cargo build --release --manifest-path fastbuild/Cargo.toml

# 3. Build extensions and Electron app
npm --prefix bare-extension run build
npm --prefix arduino-ide-extension run build
Push-Location electron-app; node ..\node_modules\webpack\bin\webpack.js --mode production
```

# PRD: Bare-IDE

A fast, modified Arduino IDE 2.x for ESP32 and Arduino boards.
Owner: Yogesh | Status: Draft v1 | Date: 2026-12-04

---

## 1. What we are making

**Bare-IDE** is a fork of the open source Arduino IDE 2.x. It does four things the normal IDE does badly:

1. Compiles ESP32 code much faster (Linux compiler through WSL, caching, parallel build, fast mode).
2. Downloads the libraries a sketch needs by itself.
3. Has the USB drivers built in (CH340, CP210x, FTDI), so the port shows up without manual fixing.
4. Tells the user which parts of their code make the build slow.

The new logic is written in **Rust**. The IDE itself stays TypeScript (Electron + Eclipse Theia), with a small extension that calls the Rust program.

---

## 2. Problems

| # | Problem |
|---|---|
| P1 | Compile is slow on Windows (many small processes, NTFS, antivirus scanning). |
| P2 | After a `fatal error: X.h: No such file or directory`, the user must find and install the library by hand. |
| P3 | Port not detected because the USB-serial driver is missing. |
| P4 | The user does not know which part of the code makes the build slow. |

Why ESP32 builds are slow in general: the ESP32 core is large (ESP-IDF, FreeRTOS, WiFi and Bluetooth stack), the first build compiles every library, and big libraries (TFT_eSPI, AsyncWebServer, ArduinoJson, BLE, SD, Audio) add hundreds of files. The compiler (GCC) is the same on Windows and Linux; the OS is what makes Windows slower.

---

## 3. Original code (base)

| Item | Value |
|---|---|
| IDE repo | `https://github.com/arduino/arduino-ide` |
| Version checked | 2.3.12 (commit `f467a6a4976344303a5a595249c64803999b7502`) |
| IDE licence | AGPL-3.0-or-later |
| Language / stack | TypeScript, Electron, Eclipse Theia 1.57.0, Node.js >=18.17 and <21 |
| Compiler backend | `arduino-cli` 1.6.0 (Go, repo `github.com/arduino/arduino-cli`, GPL-3.0). The IDE talks to it over gRPC. |

### 3.1 Folder layout (real, from the clone)

```
arduino-ide/
  arduino-ide-extension/        main IDE logic (this is where we work)
    src/node/                   backend (Node.js): talks to arduino-cli
    src/browser/                frontend (UI)
    src/common/protocol/        shared types (CoreService, etc.)
    src/node/cli-protocol/      generated gRPC code for arduino-cli
  electron-app/                 desktop shell and packaging
  docs/development.md           official build guide
  package.json, lerna.json, nx.json, yarn.lock
```

### 3.2 Backend files we will touch

| File | What it does | Our change |
|---|---|---|
| `src/node/arduino-daemon-impl.ts` | Starts `arduino-cli daemon --port 0 --config-file ... -v` as a child process and reads the gRPC port. | Optional: only used if we ever run the whole CLI in WSL. Not the first choice (see 6.2). |
| `src/node/core-service-impl.ts` | Builds the compile request (`compileRequest`) and runs compile and upload. | Main hook: set build path, jobs, build properties, call `fastbuild`. |
| `src/node/library-service-impl.ts` | Search and install libraries (`install`, `installZip`). | Reuse `install` for the auto library installer. |
| `src/node/board-discovery.ts` | Finds connected boards and ports. | Hook for the driver check (port missing). |
| `src/node/cli-error-parser.ts` | Parses compile errors from the CLI. | Detect "No such file or directory" for the retry-after-install step. |
| `src/node/config-service-impl.ts` | IDE settings. | Store Fast/Release mode and Bare-IDE settings. |
| `src/node/arduino-ide-backend-module.ts` | Registers backend services (dependency injection). | Register our new services. |

---

## 4. Features

### F1. Fast compile engine (highest priority)

| ID | Requirement |
|---|---|
| F1.1 | Run the compiler on Linux through **WSL2** on Windows. On Linux and macOS, run normally. |
| F1.2 | **Persistent build folder** per sketch. Never delete it, so unchanged files and libraries are not recompiled. |
| F1.3 | **ccache** for all gcc/g++ calls, shared across projects. |
| F1.4 | Build folder in **RAM** (`/dev/shm`) when enough RAM is free, fall back to disk. |
| F1.5 | **Parallel build** with all CPU cores (`jobs = 0`). |
| F1.6 | **Fast mode** (`-Og`, debug level 0, no `-g`) for development, **Release mode** (`-Os`) for the final upload. Toggle in the toolbar. |
| F1.7 | Compile in WSL, **upload from Windows** with esptool (USB passthrough into WSL is painful). |
| F1.8 | Show the build time of every compile and the difference from the previous one. |

### F2. Auto library installer

| ID | Requirement |
|---|---|
| F2.1 | Before compile, scan all `#include <...>` lines in the sketch and its tabs. |
| F2.2 | Skip headers that come with the board core (`Arduino.h`, `WiFi.h`, `Wire.h`, `SPI.h`, ...) and local `"x.h"` includes. |
| F2.3 | Map each remaining header to a library using `providesIncludes` in `library_index.json` (update the index with `arduino-cli lib update-index`). |
| F2.4 | If one header matches many libraries, pick the most popular or newest, or show a short list to choose. |
| F2.5 | Install through the existing `LibraryService.install` in `library-service-impl.ts` (or `arduino-cli lib install`). Show progress in the IDE. |
| F2.6 | Save installed versions in a small lock file in the sketch folder, so builds are repeatable. |
| F2.7 | Work offline with already downloaded libraries. Show a clear message when there is no internet. |
| F2.8 | If a build fails with `No such file or directory`, install the missing library and retry once. |

### F3. Built-in USB drivers

| Chip | VID:PID |
|---|---|
| CH340 | 1A86:7523 |
| CP2102 | 10C4:EA60 |
| FTDI | 0403:6001 |

| ID | Requirement |
|---|---|
| F3.1 | Bundle the driver installers (CH341SER, Silicon Labs CP210x, FTDI) inside the Bare-IDE package. |
| F3.2 | Detect connected USB devices and match VID:PID. Install only the driver that is needed. |
| F3.3 | Windows: install with `pnputil /add-driver <file>.inf /install` (needs admin, ask once). |
| F3.4 | Linux: no driver needed, add the user to the `dialout` group once, with permission (`sudo usermod -aG dialout $USER`). |
| F3.5 | Skip the install if Windows already has a working driver. ESP32-S2/S3/C3 native USB needs no driver on Windows 10/11. |
| F3.6 | Toolbar button: **Fix port / driver**. A port shown as "Unknown device" triggers the check. |
| F3.7 | Check the licence of each bundled driver before shipping (CH340 and Silicon Labs allow redistribution, read their terms). |

### F4. Code speed advisor (warnings only)

| ID | Warning |
|---|---|
| F4.1 | `.ino` file is over about 1000 lines: suggest splitting into `.cpp` and `.h` (only the changed file rebuilds). |
| F4.2 | Large `PROGMEM` arrays or bitmaps (OLED/TFT images, fonts): suggest moving them to a separate `.cpp`. |
| F4.3 | Heavy header (TFT_eSPI, ArduinoJson, AsyncWebServer) included in many files: it is parsed once per file. |
| F4.4 | Heavy STL/templates (`std::vector`, `std::string`, `std::map`, `<functional>`): show a tip, cannot be automated. |
| F4.5 | Unused libraries (still scanned): offer to remove. |
| F4.6 | Debug flags such as `CORE_DEBUG_LEVEL=5` or `-g3` left on. |
| F4.7 | Bluetooth/BLE libraries included but not used: suggest removing. |

---

## 5. Architecture & Milestones

```
bare-ide/                        (fork of arduino-ide)
  arduino-ide-extension/         (original, small edits only)
  bare-extension/                NEW Theia extension: toggle, buttons, warnings UI
  fastbuild/                     NEW Rust program
    src/main.rs  build.rs  libs.rs  usb.rs  advisor.rs
  drivers/                       bundled driver installers
  electron-app/                  rename product to Bare-IDE
```

| # | Milestone | Done when |
|---|---|---|
| M1 | Clone and run the original IDE from source | A visible change (window title "Bare-IDE") rebuilds and runs |
| M2 | Minimal speedup inside the IDE | `setBuildPath`, `setJobs(0)`, Fast/Release mode work. Measure the time. |
| M3 | Rust `fastbuild` with WSL compile, persistent build folder, ccache, RAM build path | Compile through WSL works and is faster in a measured test |
| M4 | Connect `fastbuild` to Compile and Upload buttons | Compile and upload work from the toolbar |
| M5 | Auto library installer | Sketch with 3 missing libraries compiles with no manual step |
| M6 | Driver detection and bundled installers | Fresh PC with a CH340 board shows the port after one click |
| M7 | Code advisor warnings | All F4 warnings show in the IDE |
| M8 | Installer (`.exe`), WSL setup check, test on a clean Windows PC | Install and first build work on a clean machine |

---

## 6. Success numbers

- Full clean ESP32 build at least 2x faster than the stock IDE on the same PC.
- Rebuild after a small change: under 10 seconds for a normal sketch.
- A sketch with 3 missing libraries compiles with no manual step.
- Fresh PC with a CH340 board: port appears after one click.

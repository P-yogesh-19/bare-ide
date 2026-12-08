use std::collections::HashMap;
use std::fs;
use std::path::Path;

use crate::libs::collect_source_files;
use crate::protocol::{AdvisorWarning, Event};

const HEAVY_HEADERS: &[&str] = &[
    "TFT_eSPI.h",
    "ArduinoJson.h",
    "ESPAsyncWebServer.h",
    "AsyncWebServer.h",
];

const BLE_HEADERS: &[&str] = &["BLEDevice.h", "BluetoothSerial.h", "NimBLEDevice.h"];

pub fn analyze_sketch(sketch_dir: &str) -> Event {
    let mut warnings = Vec::new();
    let mut heavy_include_counts: HashMap<&'static str, Vec<String>> = HashMap::new();

    for path in collect_source_files(Path::new(sketch_dir), 3) {
        let ext = path.extension().and_then(|e| e.to_str()).unwrap_or("");
        let Ok(content) = fs::read_to_string(&path) else {
            continue;
        };
        let file_name = path
            .file_name()
            .and_then(|s| s.to_str())
            .unwrap_or("unknown")
            .to_string();

        analyze_file_content(&file_name, ext, &content, &mut warnings, &mut heavy_include_counts);
    }

    for (header, files) in heavy_include_counts {
        if files.len() >= 2 {
            warnings.push(AdvisorWarning {
                code: "F4.3".into(),
                severity: "warning".into(),
                file: files.join(", "),
                line: None,
                message: format!(
                    "Heavy header <{header}> is included in {} files.",
                    files.len()
                ),
                suggestion: format!(
                    "Forward-declare or wrap <{header}> in a single .cpp so it is not re-parsed in every translation unit."
                ),
            });
        }
    }

    Event::AdvisorResult { warnings }
}

pub fn analyze_file_content(
    file_name: &str,
    ext: &str,
    content: &str,
    warnings: &mut Vec<AdvisorWarning>,
    heavy_include_counts: &mut HashMap<&'static str, Vec<String>>,
) {
    let lines: Vec<&str> = content.lines().collect();

    // F4.1: .ino > 1000 lines
    if ext == "ino" && lines.len() > 1000 {
        warnings.push(AdvisorWarning {
            code: "F4.1".into(),
            severity: "warning".into(),
            file: file_name.to_string(),
            line: Some(lines.len()),
            message: format!("{file_name} has {} lines.", lines.len()),
            suggestion: "Split large .ino files into .cpp and .h modules so only changed files recompile.".into(),
        });
    }

    // F4.2: Large PROGMEM arrays/bitmaps
    for (idx, line) in lines.iter().enumerate() {
        if line.contains("PROGMEM") && line.contains('[') {
            let block_len = lines[idx..]
                .iter()
                .take_while(|l| !l.contains(';'))
                .count();
            if block_len >= 40 {
                warnings.push(AdvisorWarning {
                    code: "F4.2".into(),
                    severity: "warning".into(),
                    file: file_name.to_string(),
                    line: Some(idx + 1),
                    message: "Large PROGMEM array or bitmap detected.".into(),
                    suggestion: "Move large bitmaps/fonts to a separate .cpp file with extern declarations so they are not recompiled on every edit.".into(),
                });
                break;
            }
        }
    }

    // F4.3: Heavy headers
    for &heavy in HEAVY_HEADERS {
        if content.contains(&format!("<{heavy}>")) || content.contains(&format!("\"{heavy}\"")) {
            heavy_include_counts
                .entry(heavy)
                .or_default()
                .push(file_name.to_string());
        }
    }

    // F4.4: Heavy STL / templates
    for token in ["std::vector", "std::string", "std::map", "<functional>"] {
        if content.contains(token) {
            warnings.push(AdvisorWarning {
                code: "F4.4".into(),
                severity: "info".into(),
                file: file_name.to_string(),
                line: None,
                message: format!("Heavy C++ STL/template usage ({token}) slows down GCC parsing."),
                suggestion: "Consider fixed-size arrays or lightweight alternatives in hot-rebuilt files.".into(),
            });
            break;
        }
    }

    // F4.6: Debug flags left on
    if content.contains("CORE_DEBUG_LEVEL=5") || content.contains("-g3") {
        warnings.push(AdvisorWarning {
            code: "F4.6".into(),
            severity: "warning".into(),
            file: file_name.to_string(),
            line: None,
            message: "Verbose debug flag (CORE_DEBUG_LEVEL=5 or -g3) detected.".into(),
            suggestion: "Use Fast mode (debug level 0, no -g) during development for faster compiles.".into(),
        });
    }

    // F4.7: Bluetooth/BLE included but unused
    for &ble in BLE_HEADERS {
        if content.contains(ble) {
            let used = content.contains("BLEDevice::")
                || content.contains("BluetoothSerial ")
                || content.contains("NimBLEDevice::");
            if !used {
                warnings.push(AdvisorWarning {
                    code: "F4.7".into(),
                    severity: "warning".into(),
                    file: file_name.to_string(),
                    line: None,
                    message: format!("<{ble}> is included but no BLE/Bluetooth symbols appear to be used."),
                    suggestion: "Remove unused Bluetooth/BLE includes to skip compiling the heavy BT stack.".into(),
                });
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn detects_large_ino_stl_debug_and_unused_ble() {
        let mut code = String::from("#include <BLEDevice.h>\n#define CORE_DEBUG_LEVEL=5\nstd::vector<int> v;\n");
        for _ in 0..1005 {
            code.push_str("int x = 0;\n");
        }
        let mut warnings = Vec::new();
        let mut counts = HashMap::new();
        analyze_file_content("sketch.ino", "ino", &code, &mut warnings, &mut counts);

        let codes: Vec<&str> = warnings.iter().map(|w| w.code.as_str()).collect();
        assert!(codes.contains(&"F4.1"));
        assert!(codes.contains(&"F4.4"));
        assert!(codes.contains(&"F4.6"));
        assert!(codes.contains(&"F4.7"));
    }
}

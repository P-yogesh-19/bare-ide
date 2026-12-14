#!/usr/bin/env bash
set -euo pipefail

echo "=== Bare-IDE WSL2 Fast-Build Setup ==="

# 1. Install ccache and tools
sudo apt-get update
sudo apt-get install -y ccache curl python3 python3-serial

# 2. Install arduino-cli if missing
if ! command -v arduino-cli >/dev/null 2>&1; then
  curl -fsSL https://raw.githubusercontent.com/arduino/arduino-cli/master/install.sh | BINDIR="$HOME/.local/bin" sh
  export PATH="$HOME/.local/bin:$PATH"
fi

# 3. Initialize config and ESP32 core
arduino-cli config init --overwrite || true
arduino-cli config add board_manager.additional_urls https://espressif.github.io/arduino-esp32/package_esp32_index.json
arduino-cli core update-index
arduino-cli core install arduino:avr
arduino-cli core install esp32:esp32

echo "=== WSL2 setup complete! ==="
echo "ccache: $(command -v ccache)"
echo "arduino-cli: $(command -v arduino-cli)"

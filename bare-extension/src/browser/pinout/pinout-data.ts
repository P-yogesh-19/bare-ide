export type PinCategory = 'power' | 'digital' | 'analog' | 'pwm' | 'comm';

export interface BoardPinInfo {
  readonly pin: string;
  readonly header: 'top' | 'bottom' | 'left' | 'right';
  readonly category: PinCategory;
  readonly x?: number;
  readonly y?: number;
  readonly mcuPin?: string;
  readonly functions: string[];
  readonly notes: string;
}

export interface BoardPinoutSpec {
  readonly id: string;
  readonly name: string;
  readonly layout: 'uno' | 'dual-inline';
  readonly mcu: string;
  readonly voltage: string;
  readonly flash: string;
  readonly sram: string;
  readonly clock: string;
  readonly pins: BoardPinInfo[];
}

export const BOARD_PINOUTS: BoardPinoutSpec[] = [
  {
    id: 'arduino-uno',
    name: 'Arduino Uno Rev3 (ATmega328P)',
    layout: 'uno',
    mcu: 'ATmega328P',
    voltage: '5V',
    flash: '32 KB',
    sram: '2 KB',
    clock: '16 MHz',
    pins: [
      // Top Header (exact Wokwi @wokwi/elements coordinates, left to right)
      { pin: 'SCL', header: 'top', category: 'comm', x: 87, y: 9, mcuPin: 'PC5', functions: ['I2C SCL', 'Tied to A5'], notes: 'Hardware I2C Clock (Wire). Electrically connected to A5.' },
      { pin: 'SDA', header: 'top', category: 'comm', x: 97, y: 9, mcuPin: 'PC4', functions: ['I2C SDA', 'Tied to A4'], notes: 'Hardware I2C Data (Wire). Electrically connected to A4.' },
      { pin: 'AREF', header: 'top', category: 'analog', x: 106, y: 9, mcuPin: 'AREF', functions: ['Analog Reference'], notes: 'External ADC reference (0-5V). Call analogReference(EXTERNAL) before driving.' },
      { pin: 'GND', header: 'top', category: 'power', x: 115.5, y: 9, functions: ['Ground'], notes: 'Digital header ground reference.' },
      { pin: 'D13', header: 'top', category: 'comm', x: 125, y: 9, mcuPin: 'PB5', functions: ['SCK', 'LED_BUILTIN'], notes: 'SPI Clock + On-board L LED (buffered/series resistor).' },
      { pin: 'D12', header: 'top', category: 'comm', x: 134.5, y: 9, mcuPin: 'PB4', functions: ['MISO', 'GPIO'], notes: 'Hardware SPI Master In Slave Out (max 20mA recommended, 40mA abs).' },
      { pin: 'D11', header: 'top', category: 'pwm', x: 144, y: 9, mcuPin: 'PB3', functions: ['MOSI', 'PWM ~ (~490Hz)'], notes: 'Hardware SPI MOSI + 8-bit PWM (Timer2).' },
      { pin: 'D10', header: 'top', category: 'pwm', x: 153.5, y: 9, mcuPin: 'PB2', functions: ['SS', 'PWM ~ (~490Hz)'], notes: 'Hardware SPI Chip Select + 8-bit PWM (Timer1).' },
      { pin: 'D9', header: 'top', category: 'pwm', x: 163, y: 9, mcuPin: 'PB1', functions: ['PWM ~ (~490Hz)'], notes: '8-bit PWM (Timer1); Servo library uses Timer1.' },
      { pin: 'D8', header: 'top', category: 'digital', x: 173, y: 9, mcuPin: 'PB0', functions: ['GPIO', 'ICP1'], notes: 'General purpose Digital I/O (Timer1 Input Capture).' },
      { pin: 'D7', header: 'top', category: 'digital', x: 189, y: 9, mcuPin: 'PD7', functions: ['GPIO', 'AIN1'], notes: 'General purpose Digital I/O.' },
      { pin: 'D6', header: 'top', category: 'pwm', x: 198.5, y: 9, mcuPin: 'PD6', functions: ['PWM ~ (~980Hz)'], notes: '8-bit PWM (Timer0).' },
      { pin: 'D5', header: 'top', category: 'pwm', x: 208, y: 9, mcuPin: 'PD5', functions: ['PWM ~ (~980Hz)'], notes: '8-bit PWM (Timer0).' },
      { pin: 'D4', header: 'top', category: 'digital', x: 217.5, y: 9, mcuPin: 'PD4', functions: ['GPIO', 'T0'], notes: 'General purpose Digital I/O.' },
      { pin: 'D3', header: 'top', category: 'pwm', x: 227, y: 9, mcuPin: 'PD3', functions: ['PWM ~ (~490Hz)', 'INT1'], notes: '8-bit PWM (Timer2) + External Interrupt 1.' },
      { pin: 'D2', header: 'top', category: 'digital', x: 236.5, y: 9, mcuPin: 'PD2', functions: ['INT0', 'GPIO'], notes: 'External Hardware Interrupt 0.' },
      { pin: 'D1', header: 'top', category: 'comm', x: 246, y: 9, mcuPin: 'PD1', functions: ['TX (UART)'], notes: 'Hardware Serial Transmit — avoid if using USB Serial.' },
      { pin: 'D0', header: 'top', category: 'comm', x: 255.5, y: 9, mcuPin: 'PD0', functions: ['RX (UART)'], notes: 'Hardware Serial Receive — avoid if using USB Serial.' },

      // Bottom Header (exact Wokwi @wokwi/elements coordinates, left to right)
      { pin: 'IOREF', header: 'bottom', category: 'power', x: 131, y: 191.5, functions: ['5V IO Reference'], notes: 'Outputs 5V so R3 shields can detect board logic voltage.' },
      { pin: 'RESET', header: 'bottom', category: 'power', x: 140.5, y: 191.5, functions: ['Active-LOW Reset'], notes: 'Pull LOW to reset ATmega328P.' },
      { pin: '3.3V', header: 'bottom', category: 'power', x: 150, y: 191.5, functions: ['3.3V Out (50mA)'], notes: 'On-board 3.3V regulator output; max 50mA.' },
      { pin: '5V', header: 'bottom', category: 'power', x: 160, y: 191.5, functions: ['Regulated 5V'], notes: 'Regulated 5V rail (~500mA USB, ~800mA via VIN).' },
      { pin: 'GND1', header: 'bottom', category: 'power', x: 169.5, y: 191.5, functions: ['Ground'], notes: 'Power header ground.' },
      { pin: 'GND2', header: 'bottom', category: 'power', x: 179, y: 191.5, functions: ['Ground'], notes: 'Power header ground.' },
      { pin: 'VIN', header: 'bottom', category: 'power', x: 188.5, y: 191.5, functions: ['Input 7-12V'], notes: 'External unregulated power input before 5V regulator.' },
      { pin: 'A0', header: 'bottom', category: 'analog', x: 208, y: 191.5, mcuPin: 'PC0', functions: ['ADC0', 'D14'], notes: '10-bit ADC (0-1023) or Digital I/O 14.' },
      { pin: 'A1', header: 'bottom', category: 'analog', x: 217.5, y: 191.5, mcuPin: 'PC1', functions: ['ADC1', 'D15'], notes: '10-bit ADC (0-1023) or Digital I/O 15.' },
      { pin: 'A2', header: 'bottom', category: 'analog', x: 227, y: 191.5, mcuPin: 'PC2', functions: ['ADC2', 'D16'], notes: '10-bit ADC (0-1023) or Digital I/O 16.' },
      { pin: 'A3', header: 'bottom', category: 'analog', x: 236.5, y: 191.5, mcuPin: 'PC3', functions: ['ADC3', 'D17'], notes: '10-bit ADC (0-1023) or Digital I/O 17.' },
      { pin: 'A4', header: 'bottom', category: 'comm', x: 246, y: 191.5, mcuPin: 'PC4', functions: ['SDA', 'ADC4', 'D18'], notes: 'Hardware I2C SDA (tied to top SDA pin) or ADC4 / D18.' },
      { pin: 'A5', header: 'bottom', category: 'comm', x: 255.5, y: 191.5, mcuPin: 'PC5', functions: ['SCL', 'ADC5', 'D19'], notes: 'Hardware I2C SCL (tied to top SCL pin) or ADC5 / D19.' },
    ],
  },
  {
    id: 'arduino-nano',
    name: 'Arduino Nano (ATmega328P)',
    layout: 'dual-inline',
    mcu: 'ATmega328P',
    voltage: '5V',
    flash: '32 KB',
    sram: '2 KB',
    clock: '16 MHz',
    pins: [
      { pin: 'VIN', header: 'left', category: 'power', functions: ['Input Voltage (7-12V)'], notes: 'External unregulated power input' },
      { pin: '5V', header: 'left', category: 'power', functions: ['Regulated 5V'], notes: 'Power output / regulated 5V input' },
      { pin: '3.3V', header: 'left', category: 'power', functions: ['3.3V Output'], notes: 'From USB-UART chip (max 50mA)' },
      { pin: 'GND', header: 'left', category: 'power', functions: ['Ground'], notes: 'Common ground' },
      { pin: 'A0-A3', header: 'left', category: 'analog', functions: ['ADC0-3', 'Digital'], notes: '10-bit Analog Input or Digital I/O' },
      { pin: 'A4', header: 'left', category: 'comm', functions: ['SDA', 'ADC4'], notes: 'Hardware I2C Data' },
      { pin: 'A5', header: 'left', category: 'comm', functions: ['SCL', 'ADC5'], notes: 'Hardware I2C Clock' },
      { pin: 'A6 / A7', header: 'left', category: 'analog', functions: ['ADC6-7 (Analog Only)'], notes: 'Analog input ONLY — cannot be used as digital I/O' },
      { pin: 'D0 / D1', header: 'right', category: 'comm', functions: ['RX / TX'], notes: 'Hardware UART Serial' },
      { pin: 'D2 / D3', header: 'right', category: 'pwm', functions: ['INT0/1', 'D3 PWM ~'], notes: 'Hardware Interrupts; D3 supports PWM' },
      { pin: 'D5 / D6', header: 'right', category: 'pwm', functions: ['PWM ~'], notes: '8-bit PWM (~980 Hz)' },
      { pin: 'D9 / D10', header: 'right', category: 'pwm', functions: ['PWM ~', 'D10 SS'], notes: '8-bit PWM (~490 Hz)' },
      { pin: 'D11 / D12', header: 'right', category: 'comm', functions: ['MOSI / MISO'], notes: 'Hardware SPI (D11 also PWM ~)' },
      { pin: 'D13', header: 'right', category: 'comm', functions: ['SCK', 'LED_BUILTIN'], notes: 'SPI Clock + On-board LED' },
    ],
  },
  {
    id: 'arduino-mega',
    name: 'Arduino Mega 2560',
    layout: 'dual-inline',
    mcu: 'ATmega2560',
    voltage: '5V',
    flash: '256 KB',
    sram: '8 KB',
    clock: '16 MHz',
    pins: [
      { pin: 'VIN / 5V / 3.3V', header: 'left', category: 'power', functions: ['Power Rails'], notes: 'VIN 7-12V, regulated 5V & 3.3V' },
      { pin: 'A0-A15', header: 'left', category: 'analog', functions: ['16x 10-bit ADC'], notes: '16 Analog inputs (also usable as Digital I/O)' },
      { pin: 'D20 / D21', header: 'left', category: 'comm', functions: ['SDA / SCL'], notes: 'Hardware I2C (Wire) + INT3/INT2' },
      { pin: 'D0 / D1', header: 'right', category: 'comm', functions: ['Serial0 RX/TX'], notes: 'USB Serial' },
      { pin: 'D14-D19', header: 'right', category: 'comm', functions: ['Serial1 / 2 / 3'], notes: '3 extra hardware UART ports' },
      { pin: 'D2-D13, D44-D46', header: 'right', category: 'pwm', functions: ['15x PWM ~'], notes: '15 hardware PWM outputs' },
      { pin: 'D50-D53', header: 'right', category: 'comm', functions: ['MISO / MOSI / SCK / SS'], notes: 'Hardware SPI bus' },
    ],
  },
  {
    id: 'esp32',
    name: 'ESP32 Dev Module',
    layout: 'dual-inline',
    mcu: 'ESP32-WROOM-32',
    voltage: '3.3V',
    flash: '4 MB',
    sram: '520 KB',
    clock: '240 MHz',
    pins: [
      { pin: 'VIN / 5V', header: 'left', category: 'power', functions: ['5V USB / VIN'], notes: 'Feeds on-board 3.3V regulator (GPIO pins are 3.3V ONLY!)' },
      { pin: '3V3 / GND', header: 'left', category: 'power', functions: ['3.3V Power & Ground'], notes: 'Logic level is strictly 3.3V — not 5V tolerant' },
      { pin: 'GPIO34-39', header: 'left', category: 'analog', functions: ['ADC1 (Input Only)'], notes: 'Input ONLY, no internal pull-up/pull-down' },
      { pin: 'GPIO32-33', header: 'left', category: 'analog', functions: ['ADC1', 'Touch', 'PWM'], notes: 'Safe ADC1 channels (work even with Wi-Fi active)' },
      { pin: 'GPIO25 / 26', header: 'left', category: 'analog', functions: ['DAC1 / DAC2', 'ADC2'], notes: 'True 8-bit Analog DAC outputs' },
      { pin: 'GPIO21 / 22', header: 'right', category: 'comm', functions: ['SDA / SCL (I2C)'], notes: 'Default hardware I2C pins' },
      { pin: 'GPIO18/19/23/5', header: 'right', category: 'comm', functions: ['VSPI'], notes: 'Default hardware SPI pins (SCK/MISO/MOSI/CS)' },
      { pin: 'GPIO1 / 3', header: 'right', category: 'comm', functions: ['UART0 TX / RX'], notes: 'USB Serial debug port' },
      { pin: 'GPIO16 / 17', header: 'right', category: 'comm', functions: ['UART2 RX2 / TX2'], notes: 'Recommended second hardware UART' },
      { pin: 'GPIO0/2/12/15', header: 'right', category: 'digital', functions: ['Strapping Pins'], notes: 'Boot-mode sensitive — avoid external pull-ups/downs at boot' },
      { pin: 'GPIO2', header: 'right', category: 'pwm', functions: ['LED_BUILTIN', 'PWM'], notes: 'On-board blue LED on most DevKit boards' },
    ],
  },
  {
    id: 'esp8266',
    name: 'ESP8266 NodeMCU (ESP-12E)',
    layout: 'dual-inline',
    mcu: 'ESP8266EX',
    voltage: '3.3V',
    flash: '4 MB',
    sram: '80 KB',
    clock: '80/160 MHz',
    pins: [
      { pin: 'VIN / 3V3 / GND', header: 'left', category: 'power', functions: ['Power Rails'], notes: 'GPIO pins are strictly 3.3V logic' },
      { pin: 'A0', header: 'left', category: 'analog', functions: ['ADC0 (0-3.3V)'], notes: 'Single 10-bit Analog Input on NodeMCU' },
      { pin: 'D1 / D2', header: 'right', category: 'comm', functions: ['SCL / SDA (I2C)'], notes: 'GPIO5 / GPIO4 — safest I2C & general-purpose GPIO pins' },
      { pin: 'D5 / D6 / D7 / D8', header: 'right', category: 'comm', functions: ['HSPI'], notes: 'SCK/MISO/MOSI/CS; D8 (GPIO15) must stay LOW at boot' },
      { pin: 'D4 (GPIO2)', header: 'right', category: 'pwm', functions: ['LED_BUILTIN', 'PWM'], notes: 'On-board LED (active LOW); must be HIGH at boot' },
      { pin: 'D3 (GPIO0)', header: 'right', category: 'digital', functions: ['FLASH Button'], notes: 'Pulling LOW at boot enters flash mode' },
    ],
  },
];

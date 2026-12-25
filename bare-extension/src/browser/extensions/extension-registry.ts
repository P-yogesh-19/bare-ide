import { Emitter, Event } from '@theia/core';
import { inject, injectable } from 'inversify';
import { CustomExtensionRecord, CustomExtensionStore } from './custom-extension-store';

export interface BareExtensionMetadata {
  readonly id: string;
  readonly name: string;
  readonly version: string;
  readonly publisher: string;
  readonly shortDescription: string;
  readonly description: string;
  readonly iconSvg: string;
  readonly features: string[];
  readonly supportedBoards: string[];
  readonly permissions: string[];
  readonly defaultInstalled: boolean;
  readonly openCommandId?: string;
  readonly isCustom?: boolean;
}

export interface BareExtensionState {
  installed: boolean;
  enabled: boolean;
}

const STORAGE_KEY = 'bare_ide_extensions_state_v1';

const PINOUT_ICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="48" height="48" fill="none">
  <rect x="2" y="2" width="44" height="44" rx="10" fill="#16222f" stroke="#2f6fed" stroke-width="1.5"/>
  <rect x="14" y="14" width="20" height="20" rx="3" fill="#1d3557" stroke="#38bdf8" stroke-width="1.8"/>
  <rect x="19" y="19" width="10" height="10" rx="1.5" fill="#38bdf8" fill-opacity="0.25" stroke="#38bdf8" stroke-width="1.2"/>
  <path d="M18 8v6M24 8v6M30 8v6M18 34v6M24 34v6M30 34v6M8 18h6M8 24h6M8 30h6M34 18h6M34 24h6M34 30h6" stroke="#38bdf8" stroke-width="2" stroke-linecap="round"/>
  <circle cx="18" cy="8" r="1.5" fill="#22c55e"/>
  <circle cx="30" cy="8" r="1.5" fill="#f59e0b"/>
  <circle cx="40" cy="24" r="1.5" fill="#a855f7"/>
</svg>`;

const ESPCONNECT_ICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="48" height="48" fill="none">
  <rect x="2" y="2" width="44" height="44" rx="10" fill="#18241d" stroke="#22c55e" stroke-width="1.5"/>
  <path d="M26 10L15 26h9l-2 12 11-16h-9l2-12z" fill="#22c55e" fill-opacity="0.25" stroke="#4ade80" stroke-width="1.8" stroke-linejoin="round"/>
</svg>`;

const MEMORY_ICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="48" height="48" fill="none">
  <rect x="2" y="2" width="44" height="44" rx="10" fill="#231c2e" stroke="#a855f7" stroke-width="1.5"/>
  <rect x="11" y="26" width="6" height="11" rx="1.5" fill="#38bdf8"/>
  <rect x="21" y="18" width="6" height="19" rx="1.5" fill="#a855f7"/>
  <rect x="31" y="12" width="6" height="25" rx="1.5" fill="#22c55e"/>
</svg>`;

const CIRCUIT_BENCH_ICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="48" height="48"><rect x="2" y="2" width="44" height="44" fill="#f7f3e8" stroke="#b5533c" stroke-width="2"/><path d="M8 24h8l3-8 5 16 5-16 3 8h8" fill="none" stroke="#3b3733" stroke-width="2.5"/></svg>`;

export const BARE_EXTENSIONS_CATALOG: BareExtensionMetadata[] = [
  {
    id: 'circuit-bench',
    name: 'Circuit Bench',
    version: '1.0.0',
    publisher: 'P Yogesh',
    shortDescription: 'Offline circuit design and simulation inside Bare-IDE.',
    description:
      'Drag parts, wire them, write a sketch and simulate it in a Bare-IDE style panel.',
    iconSvg: CIRCUIT_BENCH_ICON_SVG,
    features: [
      '1250 parts with images',
      'Design, Code and Simulate pages',
      'Schematic and real view',
    ],
    supportedBoards: ['Arduino Uno', 'ESP32 Dev Module', 'ESP8266 NodeMCU'],
    permissions: ['Open local circuit files', 'Save circuit files'],
    defaultInstalled: true,
    openCommandId: 'bare.ext.circuit-bench.open',
  },
  {
    id: 'pinout-reference',
    name: 'Pinout & Board Reference',
    version: '1.0.0',
    publisher: 'Bare-IDE Official',
    shortDescription: 'Interactive pinout diagrams & quick specs for Uno, Nano, Mega, ESP32, and ESP8266.',
    description:
      'Explore interactive hardware pinouts side-by-side with your sketch. Filter Power, Digital, Analog, PWM, and I2C/SPI/UART pins, inspect alternate functions and hardware warnings, and copy formatted pin references in one click.',
    iconSvg: PINOUT_ICON_SVG,
    features: [
      'Interactive top-down SVG pinout diagrams for Arduino Uno, Nano, Mega 2560, ESP32, and ESP8266',
      'Category filter pills: All, Power, Digital, Analog, PWM, and I2C / SPI / UART',
      'Click any pin to view alternate functions, electrical limits, and strapping/ADC warnings',
      'Quick Reference pin table with one-click Copy Pinout to clipboard',
    ],
    supportedBoards: ['Arduino Uno', 'Arduino Nano', 'Arduino Mega 2560', 'ESP32 Dev Module', 'ESP8266 NodeMCU'],
    permissions: ['Read selected board configuration', 'Clipboard write (Copy Pinout)'],
    defaultInstalled: false,
    openCommandId: 'bare.openPinoutPanel',
  },
  {
    id: 'espconnect-tools',
    name: 'ESPConnect Flash & Partitions',
    version: '1.0.0',
    publisher: 'Bare-IDE Official',
    shortDescription: 'Inspect ESP32 chip info, read partition tables, backup flash, and flash binaries.',
    description:
      'Built-in ESP32 hardware toolkit for reading chip MAC/flash size, inspecting partition tables, backing up flash memory to .bin, and flashing prebuilt binaries.',
    iconSvg: ESPCONNECT_ICON_SVG,
    features: [
      'Device Info (Chip, MAC address, flash size, crystal)',
      'Read ESP32 partition table directly over serial',
      'Backup & restore flash binaries without external tools',
    ],
    supportedBoards: ['ESP32 Dev Module', 'ESP32-S3', 'ESP32-C3'],
    permissions: ['Serial port access (esptool)', 'Local filesystem read/write'],
    defaultInstalled: true,
    openCommandId: 'bare.toggleSidebar',
  },
  {
    id: 'memory-visualizer',
    name: 'Memory & Flash Visualizer',
    version: '0.9.0',
    publisher: 'Bare-IDE Labs',
    shortDescription: 'Visual Flash & SRAM usage breakdown after every compile (Coming Soon).',
    description:
      'Planned extension to display a visual bar chart of Flash and SRAM consumption after each compilation with early overflow warnings.',
    iconSvg: MEMORY_ICON_SVG,
    features: [
      'Flash & SRAM percentage bars per build',
      'Per-section (.text, .data, .bss) breakdown',
    ],
    supportedBoards: ['Arduino Uno', 'Nano', 'Mega 2560', 'ESP32', 'ESP8266'],
    permissions: ['Read compile summary'],
    defaultInstalled: false,
  },
];

@injectable()
export class BareExtensionRegistry {
  private readonly onDidChangeEmitter = new Emitter<void>();
  readonly onDidChange: Event<void> = this.onDidChangeEmitter.event;

  private states: Record<string, BareExtensionState> = {};
  private customExtensions: BareExtensionMetadata[] = [];

  constructor(
    @inject(CustomExtensionStore)
    private readonly customStore: CustomExtensionStore
  ) {
    this.loadState();
    void this.loadCustomExtensions();
  }

  private async loadCustomExtensions(): Promise<void> {
    const records = await this.customStore.getAll();
    this.customExtensions = records.map((r) => ({
      ...r.metadata,
      isCustom: true,
    }));
    for (const ext of this.customExtensions) {
      if (!this.states[ext.id]) {
        this.states[ext.id] = { installed: true, enabled: true };
      }
    }
    this.onDidChangeEmitter.fire();
  }

  async addCustomExtension(record: CustomExtensionRecord): Promise<void> {
    const meta: BareExtensionMetadata = { ...record.metadata, isCustom: true };
    const idx = this.customExtensions.findIndex((e) => e.id === meta.id);
    if (idx >= 0) {
      this.customExtensions[idx] = meta;
    } else {
      this.customExtensions.push(meta);
    }
    this.states[meta.id] = { installed: true, enabled: true };
    this.saveState();
  }

  async removeCustomExtension(id: string): Promise<void> {
    this.customExtensions = this.customExtensions.filter((e) => e.id !== id);
    await this.customStore.remove(id);
    delete this.states[id];
    this.saveState();
  }

  private loadState(): void {
    const defaults: Record<string, BareExtensionState> = {};
    for (const ext of BARE_EXTENSIONS_CATALOG) {
      defaults[ext.id] = {
        installed: ext.defaultInstalled,
        enabled: ext.defaultInstalled,
      };
    }
    try {
      const raw = typeof window !== 'undefined' ? window.localStorage.getItem(STORAGE_KEY) : null;
      if (raw) {
        const parsed = JSON.parse(raw) as Record<string, BareExtensionState>;
        this.states = { ...defaults, ...parsed };
        return;
      }
    } catch {
      // Ignore malformed storage
    }
    this.states = defaults;
  }

  private saveState(): void {
    try {
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(this.states));
      }
    } catch {
      // Ignore storage errors
    }
    this.onDidChangeEmitter.fire();
  }

  getAll(): BareExtensionMetadata[] {
    return [...BARE_EXTENSIONS_CATALOG, ...this.customExtensions];
  }

  getById(id: string): BareExtensionMetadata | undefined {
    return this.getAll().find((e) => e.id === id);
  }

  getState(id: string): BareExtensionState {
    return this.states[id] ?? { installed: false, enabled: false };
  }

  isInstalled(id: string): boolean {
    return this.getState(id).installed;
  }

  isEnabled(id: string): boolean {
    const st = this.getState(id);
    return st.installed && st.enabled;
  }

  async install(id: string): Promise<void> {
    this.states[id] = { installed: true, enabled: true };
    this.saveState();
  }

  async uninstall(id: string): Promise<void> {
    const ext = this.getById(id);
    if (ext?.isCustom) {
      await this.removeCustomExtension(id);
      return;
    }
    this.states[id] = { installed: false, enabled: false };
    this.saveState();
  }

  setEnabled(id: string, enabled: boolean): void {
    const cur = this.getState(id);
    if (!cur.installed) {
      return;
    }
    this.states[id] = { installed: true, enabled };
    this.saveState();
  }
}

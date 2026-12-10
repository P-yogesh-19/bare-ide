export type BuildMode = 'fast' | 'release';

export const BARE_SERVICE_PATH = '/services/bare-ide';

export const BareService = Symbol('BareService');

export interface BuildOptions {
  sketch: string;
  fqbn: string;
  mode: BuildMode;
  autoInstallLibs: boolean;
}

export interface BuildResultEvent {
  event: 'build-result';
  success: boolean;
  bin_path?: string;
  build_path: string;
  duration_ms: number;
  delta_ms?: number;
  used_wsl: boolean;
  used_ram_disk: boolean;
  error?: string;
}

export interface AdvisorWarning {
  code: string;
  severity: string;
  file: string;
  line?: number;
  message: string;
  suggestion: string;
}

export interface UsbDeviceStatus {
  vid: string;
  pid: string;
  chip: string;
  driver_needed: boolean;
  driver_installed: boolean;
  inf_name?: string;
  port?: string;
  message: string;
}

export interface WslStatus {
  available: boolean;
  wsl2: boolean;
  arduino_cli_in_wsl: boolean;
  ccache_in_wsl: boolean;
  message: string;
}

export interface EspInfoResult {
  port: string;
  chip?: string;
  mac?: string;
  flash_size?: string;
  crystal?: string;
  raw: string;
}

export interface EspPartition {
  name: string;
  ptype: string;
  subtype: string;
  offset: string;
  size_kb: number;
}

export interface BareService {
  build(options: BuildOptions): Promise<BuildResultEvent>;
  upload(sketch: string, fqbn: string, port: string, binPath?: string): Promise<{ success: boolean; message: string }>;
  advise(sketch: string): Promise<AdvisorWarning[]>;
  checkDrivers(install: boolean): Promise<UsbDeviceStatus[]>;
  checkWsl(): Promise<WslStatus>;
  espInfo(port: string): Promise<EspInfoResult>;
  espPartitions(port: string): Promise<EspPartition[]>;
  espErase(port: string): Promise<string>;
  espBackup(port: string, outFile: string): Promise<string>;
  espFlashBin(port: string, binFile: string, offset?: string): Promise<string>;
}

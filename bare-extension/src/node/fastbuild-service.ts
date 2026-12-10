import { injectable } from 'inversify';
import { spawn } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';
import {
  AdvisorWarning,
  BareService,
  BuildOptions,
  BuildResultEvent,
  EspInfoResult,
  EspPartition,
  UsbDeviceStatus,
  WslStatus,
} from '../common/bare-protocol';

@injectable()
export class FastbuildServiceImpl implements BareService {
  private getBinaryPath(): string {
    const exe = process.platform === 'win32' ? 'fastbuild.exe' : 'fastbuild';
    const candidates = [
      process.env.BARE_FASTBUILD_PATH,
      path.resolve(__dirname, '..', '..', '..', exe),
      path.resolve(__dirname, '..', '..', '..', 'fastbuild', 'target', 'release', exe),
    ].filter((p): p is string => Boolean(p));
    return candidates.find((p) => fs.existsSync(p)) || candidates[0];
  }

  private getDriversDir(): string {
    return path.resolve(__dirname, '..', '..', '..', 'drivers');
  }

  private runFastbuild<T>(payload: Record<string, unknown>): Promise<T> {
    return new Promise((resolve, reject) => {
      const child = spawn(this.getBinaryPath(), ['--stdio'], {
        stdio: ['pipe', 'pipe', 'pipe'],
      });

      let lastResult: T | undefined;
      let stderr = '';

      child.stdout.setEncoding('utf8');
      child.stdout.on('data', (chunk: string) => {
        for (const line of chunk.split(/\r?\n/)) {
          const trimmed = line.trim();
          if (!trimmed) continue;
          try {
            const parsed = JSON.parse(trimmed);
            if (parsed.event === 'error') {
              reject(new Error(parsed.message || 'fastbuild error'));
              return;
            }
            if (parsed.event !== 'progress') {
              lastResult = parsed as T;
            }
          } catch {
            // ignore non-JSON lines
          }
        }
      });

      child.stderr.setEncoding('utf8');
      child.stderr.on('data', (d: string) => {
        stderr += d;
      });

      child.on('error', (err) => reject(err));
      child.on('close', (code) => {
        if (lastResult !== undefined) {
          resolve(lastResult);
        } else {
          reject(new Error(stderr || `fastbuild exited with code ${code}`));
        }
      });

      child.stdin.write(JSON.stringify(payload) + '\n');
      child.stdin.end();
    });
  }

  async build(options: BuildOptions): Promise<BuildResultEvent> {
    return this.runFastbuild<BuildResultEvent>({
      cmd: 'build',
      sketch: options.sketch,
      fqbn: options.fqbn,
      mode: options.mode,
      auto_install_libs: options.autoInstallLibs,
    });
  }

  async upload(sketch: string, fqbn: string, port: string, binPath?: string): Promise<{ success: boolean; message: string }> {
    const res = await this.runFastbuild<{ event: string; message?: string }>({
      cmd: 'upload',
      sketch,
      fqbn,
      port,
      bin_path: binPath,
    });
    return {
      success: res.event !== 'error',
      message: res.message || 'Upload completed.',
    };
  }

  async advise(sketch: string): Promise<AdvisorWarning[]> {
    const res = await this.runFastbuild<{ warnings: AdvisorWarning[] }>({
      cmd: 'advise',
      sketch,
    });
    return res.warnings || [];
  }

  async checkDrivers(install: boolean): Promise<UsbDeviceStatus[]> {
    const res = await this.runFastbuild<{ devices: UsbDeviceStatus[] }>({
      cmd: 'check-drivers',
      install,
      drivers_dir: this.getDriversDir(),
    });
    return res.devices || [];
  }

  async checkWsl(): Promise<WslStatus> {
    return this.runFastbuild<WslStatus>({ cmd: 'wsl-check' });
  }

  async espInfo(port: string): Promise<EspInfoResult> {
    return this.runFastbuild<EspInfoResult>({ cmd: 'esp-info', port });
  }

  async espPartitions(port: string): Promise<EspPartition[]> {
    const res = await this.runFastbuild<{ partitions: EspPartition[] }>({
      cmd: 'esp-partitions',
      port,
    });
    return res.partitions || [];
  }

  async espErase(port: string): Promise<string> {
    const res = await this.runFastbuild<{ message?: string }>({
      cmd: 'esp-erase',
      port,
    });
    return res.message || `Flash erased on ${port}.`;
  }

  async espBackup(port: string, outFile: string): Promise<string> {
    const res = await this.runFastbuild<{ message?: string }>({
      cmd: 'esp-backup',
      port,
      out_file: outFile,
    });
    return res.message || `Backup saved to ${outFile}.`;
  }

  async espFlashBin(port: string, binFile: string, offset = '0x0'): Promise<string> {
    const res = await this.runFastbuild<{ message?: string }>({
      cmd: 'esp-flash-bin',
      port,
      bin_file: binFile,
      offset,
    });
    return res.message || `Flashed ${binFile} at ${offset}.`;
  }
}

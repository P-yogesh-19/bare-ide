import { injectable, inject } from 'inversify';
import { Command, CommandContribution, CommandRegistry, MessageService } from '@theia/core';
import { QuickInputService, StatusBar, StatusBarAlignment } from '@theia/core/lib/browser';
import { BareService, BuildMode } from '../common/bare-protocol';

export const TOGGLE_BUILD_MODE_CMD: Command = {
  id: 'bare.toggleBuildMode',
  label: 'Bare-IDE: Toggle Fast / Release Build Mode',
};

export const FIX_DRIVERS_CMD: Command = {
  id: 'bare.fixDrivers',
  label: 'Bare-IDE: Fix Port / USB Driver',
};

export const CHECK_WSL_CMD: Command = {
  id: 'bare.checkWsl',
  label: 'Bare-IDE: Check WSL2 Fast Build Environment',
};

export const ESP_INFO_CMD: Command = {
  id: 'bare.espInfo',
  label: 'Bare-IDE: ESP32 Device Info (Chip, MAC, Flash)',
};

export const ESP_PARTITIONS_CMD: Command = {
  id: 'bare.espPartitions',
  label: 'Bare-IDE: ESP32 Read Partition Table',
};

export const ESP_ERASE_CMD: Command = {
  id: 'bare.espErase',
  label: 'Bare-IDE: ESP32 Erase Flash',
};

export const ESP_BACKUP_CMD: Command = {
  id: 'bare.espBackup',
  label: 'Bare-IDE: ESP32 Backup Flash (.bin)',
};

@injectable()
export class BareFrontendContribution implements CommandContribution {
  private mode: BuildMode = 'fast';

  @inject(BareService)
  protected readonly bareService!: BareService;

  @inject(MessageService)
  protected readonly messageService!: MessageService;

  @inject(StatusBar)
  protected readonly statusBar!: StatusBar;

  @inject(QuickInputService)
  protected readonly quickInput!: QuickInputService;

  private async askPort(): Promise<string | undefined> {
    return this.quickInput.input({
      prompt: 'Enter ESP32 serial port (e.g. COM5)',
      value: 'COM5',
    });
  }

  registerCommands(commands: CommandRegistry): void {
    this.updateStatusBar();

    commands.registerCommand(TOGGLE_BUILD_MODE_CMD, {
      execute: () => {
        this.mode = this.mode === 'fast' ? 'release' : 'fast';
        this.updateStatusBar();
        this.messageService.info(
          `Bare-IDE build mode switched to ${this.mode === 'fast' ? 'Fast (-Og, debug off)' : 'Release (-Os)'}.`
        );
      },
    });

    commands.registerCommand(FIX_DRIVERS_CMD, {
      execute: async () => {
        const devices = await this.bareService.checkDrivers(true);
        if (devices.length === 0) {
          this.messageService.info('No CH340, CP210x, FTDI, or ESP32 USB devices detected.');
          return;
        }
        for (const dev of devices) {
          this.messageService.info(`${dev.chip} (${dev.vid}:${dev.pid}): ${dev.message}`);
        }
      },
    });

    commands.registerCommand(CHECK_WSL_CMD, {
      execute: async () => {
        const status = await this.bareService.checkWsl();
        this.messageService.info(status.message);
      },
    });

    commands.registerCommand(ESP_INFO_CMD, {
      execute: async () => {
        const port = await this.askPort();
        if (!port) return;
        const info = await this.bareService.espInfo(port);
        this.messageService.info(
          `[${info.port}] Chip: ${info.chip || 'unknown'} | MAC: ${info.mac || 'unknown'} | Flash: ${info.flash_size || 'unknown'} | Crystal: ${info.crystal || 'unknown'}`
        );
      },
    });

    commands.registerCommand(ESP_PARTITIONS_CMD, {
      execute: async () => {
        const port = await this.askPort();
        if (!port) return;
        const parts = await this.bareService.espPartitions(port);
        if (parts.length === 0) {
          this.messageService.warn(`No partition table found on ${port}.`);
          return;
        }
        const summary = parts
          .map((p) => `${p.name} (${p.ptype}/${p.subtype}) @ ${p.offset} [${p.size_kb} KB]`)
          .join(' | ');
        this.messageService.info(`Partitions on ${port}: ${summary}`);
      },
    });

    commands.registerCommand(ESP_ERASE_CMD, {
      execute: async () => {
        const port = await this.askPort();
        if (!port) return;
        const msg = await this.bareService.espErase(port);
        this.messageService.info(msg);
      },
    });

    commands.registerCommand(ESP_BACKUP_CMD, {
      execute: async () => {
        const port = await this.askPort();
        if (!port) return;
        const outFile = await this.quickInput.input({
          prompt: 'Output backup .bin file path',
          value: `C:\\Users\\yoges\\esp32_backup_${port}.bin`,
        });
        if (!outFile) return;
        const msg = await this.bareService.espBackup(port, outFile);
        this.messageService.info(msg);
      },
    });
  }

  private updateStatusBar(): void {
    this.statusBar.setElement('bare-build-mode', {
      text: this.mode === 'fast' ? 'MODE: FAST -Og' : 'MODE: RELEASE -Os',
      tooltip: 'Click to toggle Bare-IDE Fast / Release compile mode',
      alignment: StatusBarAlignment.LEFT,
      priority: 100,
      command: TOGGLE_BUILD_MODE_CMD.id,
    });
  }
}

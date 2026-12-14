import { injectable, inject, postConstruct } from 'inversify';
import { BaseWidget, Message } from '@theia/core/lib/browser';
import { CommandService, MessageService } from '@theia/core';
import { BareService } from '../common/bare-protocol';

@injectable()
export class BareSidebarWidget extends BaseWidget {
  static readonly ID = 'bare-ide-sidebar';
  static readonly LABEL = 'Bare-IDE Tools';

  @inject(BareService)
  protected readonly bareService!: BareService;

  @inject(CommandService)
  protected readonly commandService!: CommandService;

  @inject(MessageService)
  protected readonly messageService!: MessageService;

  private portInputEl?: HTMLInputElement;
  private portStatusEl?: HTMLSpanElement;
  private outputEl?: HTMLDivElement;
  private modeBtnEl?: HTMLButtonElement;
  private isRelease = false;

  @postConstruct()
  protected init(): void {
    this.id = BareSidebarWidget.ID;
    this.title.label = BareSidebarWidget.LABEL;
    this.title.caption = 'Bare-IDE Fast Build & ESP32 Tools';
    this.title.closable = true;
    this.title.iconClass = 'fa fa-pencil';
    this.addClass('bare-ide-panel');
    this.renderContent();
  }

  protected onActivateRequest(msg: Message): void {
    super.onActivateRequest(msg);
    this.node.focus();
  }

  private setOutput(kind: 'ok' | 'warn' | 'err', text: string): void {
    if (this.outputEl) {
      const cls =
        kind === 'ok' ? 'bare-result-ok' : kind === 'warn' ? 'bare-result-warn' : 'bare-result-err';
      this.outputEl.innerHTML = `<span class="${cls}">[${kind}]</span> ${text.replace(/</g, '&lt;')}`;
    }
  }

  private getPort(): string {
    return (this.portInputEl?.value || 'COM5').trim();
  }

  private renderContent(): void {
    this.node.innerHTML = `
      <div class="bare-ide-header">
        <span class="bare-ide-title">BARE-IDE</span>
        <span class="bare-ide-mode-badge">WSL2 + RAM</span>
      </div>

      <h3 class="bare-ide-section-label">01 BUILD ENGINE</h3>
      <div class="bare-ide-stack">
        <button class="bare-ide-btn bare-ide-btn-primary" id="bare-btn-mode">
          TOGGLE FAST -Og
        </button>
        <button class="bare-ide-btn" id="bare-btn-wsl">
          <span>Check WSL2 + ccache</span>
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">
            <rect x="2" y="2.5" width="12" height="11"/>
            <polyline points="4.5 6 6.5 8 4.5 10"/>
            <line x1="8" y1="10" x2="11.5" y2="10"/>
          </svg>
        </button>
        <button class="bare-ide-btn" id="bare-btn-driver">
          <span>Fix Port / USB Driver</span>
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">
            <path d="M6 2V5M10 2V5M4 5H12V8.5C12 10.4 10.4 12 8.5 12H7.5C5.6 12 4 10.4 4 8.5V5ZM8 12V14.5"/>
          </svg>
        </button>
      </div>

      <h3 class="bare-ide-section-label">02 ESP32 SERIAL PORT</h3>
      <div class="bare-ide-port-row">
        <div class="bare-ide-port-box">
          <span class="bare-ide-dim-arrow" aria-hidden="true">←</span>
          <input id="bare-port-input" type="text" value="COM5" placeholder="COM5" />
          <span class="bare-ide-dim-arrow" aria-hidden="true">→</span>
          <span class="bare-ide-port-status is-connected" id="bare-port-status" title="Port status"></span>
        </div>
        <button class="bare-ide-btn bare-ide-port-refresh" id="bare-btn-refresh-port" title="Detect Port / Driver">
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">
            <path d="M13 8A5 5 0 1 1 11.5 4.5"/>
            <polyline points="11.5 2 11.5 4.8 8.7 4.8"/>
          </svg>
        </button>
      </div>

      <h3 class="bare-ide-section-label">03 ESPCONNECT TOOLS</h3>
      <div class="bare-ide-stack">
        <button class="bare-ide-btn" id="bare-btn-info">
          <span>Device Info</span>
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">
            <rect x="2.5" y="2.5" width="11" height="11"/>
            <line x1="8" y1="7" x2="8" y2="11.5"/>
            <line x1="8" y1="4.5" x2="8" y2="5.5"/>
          </svg>
        </button>
        <button class="bare-ide-btn" id="bare-btn-parts">
          <span>Read Partition Table</span>
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">
            <rect x="2.5" y="2.5" width="11" height="11"/>
            <line x1="2.5" y1="6" x2="13.5" y2="6"/>
            <line x1="2.5" y1="9.5" x2="13.5" y2="9.5"/>
            <line x1="6.5" y1="6" x2="6.5" y2="13.5"/>
          </svg>
        </button>
        <button class="bare-ide-btn" id="bare-btn-backup">
          <span>Backup Flash</span>
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">
            <line x1="8" y1="2.5" x2="8" y2="10.5"/>
            <polyline points="4.5 7 8 10.5 11.5 7"/>
            <line x1="3" y1="13.5" x2="13" y2="13.5"/>
          </svg>
        </button>
        <button class="bare-ide-btn bare-ide-btn-erase" id="bare-btn-erase">
          <span>Erase Flash</span>
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">
            <line x1="3.5" y1="3.5" x2="12.5" y2="12.5"/>
            <line x1="12.5" y1="3.5" x2="3.5" y2="12.5"/>
          </svg>
        </button>
      </div>

      <h3 class="bare-ide-section-label">04 EXTENSIONS &amp; PINOUT</h3>
      <div class="bare-ide-stack">
        <button class="bare-ide-btn" id="bare-btn-extensions">
          <span>Extensions Manager</span>
        </button>
        <button class="bare-ide-btn" id="bare-btn-pinout">
          <span>Pinout &amp; Board Reference</span>
        </button>
      </div>

      <h3 class="bare-ide-section-label">05 RESULT</h3>
      <div class="bare-ide-result-box" id="bare-output-box"><span class="bare-result-ok">[ok]</span> Ready. Select an action above.</div>
    `;

    this.portInputEl = this.node.querySelector('#bare-port-input') as HTMLInputElement;
    this.portStatusEl = this.node.querySelector('#bare-port-status') as HTMLSpanElement;
    this.outputEl = this.node.querySelector('#bare-output-box') as HTMLDivElement;
    this.modeBtnEl = this.node.querySelector('#bare-btn-mode') as HTMLButtonElement;

    this.modeBtnEl?.addEventListener('click', () => {
      this.commandService.executeCommand('bare.toggleBuildMode');
      this.isRelease = !this.isRelease;
      if (this.modeBtnEl) {
        this.modeBtnEl.textContent = this.isRelease ? 'TOGGLE RELEASE -Os' : 'TOGGLE FAST -Og';
        this.modeBtnEl.classList.toggle('is-release', this.isRelease);
      }
    });

    const withLoading = async (btnId: string, fn: () => Promise<void>) => {
      const btn = this.node.querySelector(`#${btnId}`) as HTMLButtonElement | null;
      btn?.classList.add('is-loading');
      if (btn) btn.disabled = true;
      try {
        await fn();
      } finally {
        btn?.classList.remove('is-loading');
        if (btn) btn.disabled = false;
      }
    };

    this.node.querySelector('#bare-btn-wsl')?.addEventListener('click', () =>
      withLoading('bare-btn-wsl', async () => {
        const status = await this.bareService.checkWsl();
        this.setOutput(status.available && status.arduino_cli_in_wsl ? 'ok' : 'warn', status.message);
      })
    );

    const checkDrivers = (btnId: string) => () =>
      withLoading(btnId, async () => {
        const devs = await this.bareService.checkDrivers(true);
        if (devs.length === 0) {
          this.portStatusEl?.classList.remove('is-connected');
          this.setOutput('warn', 'No CH340, CP210x, FTDI, or ESP32 USB devices detected.');
        } else {
          this.portStatusEl?.classList.toggle('is-connected', devs.some((d) => d.driver_installed));
          this.setOutput(
            devs.every((d) => d.driver_installed) ? 'ok' : 'warn',
            devs.map((d) => `${d.chip} (${d.vid}:${d.pid}): ${d.message}`).join('\n')
          );
        }
      });

    this.node.querySelector('#bare-btn-driver')?.addEventListener('click', checkDrivers('bare-btn-driver'));
    this.node.querySelector('#bare-btn-refresh-port')?.addEventListener('click', checkDrivers('bare-btn-refresh-port'));

    this.node.querySelector('#bare-btn-info')?.addEventListener('click', () =>
      withLoading('bare-btn-info', async () => {
        const port = this.getPort();
        try {
          const info = await this.bareService.espInfo(port);
          this.setOutput(
            'ok',
            `Port: ${info.port}\nChip: ${info.chip || 'unknown'}\nMAC: ${info.mac || 'unknown'}\nFlash: ${info.flash_size || 'unknown'}\nCrystal: ${info.crystal || 'unknown'}`
          );
        } catch (e) {
          this.setOutput('err', String(e));
        }
      })
    );

    this.node.querySelector('#bare-btn-parts')?.addEventListener('click', () =>
      withLoading('bare-btn-parts', async () => {
        const port = this.getPort();
        try {
          const parts = await this.bareService.espPartitions(port);
          if (parts.length === 0) {
            this.setOutput('warn', `No partition table found on ${port}.`);
          } else {
            this.setOutput(
              'ok',
              parts.map((p) => `${p.name.padEnd(10)} ${p.ptype}/${p.subtype} @ ${p.offset} (${p.size_kb} KB)`).join('\n')
            );
          }
        } catch (e) {
          this.setOutput('err', String(e));
        }
      })
    );

    this.node.querySelector('#bare-btn-backup')?.addEventListener('click', () => {
      this.commandService.executeCommand('bare.espBackup');
    });

    this.node.querySelector('#bare-btn-extensions')?.addEventListener('click', () => {
      this.commandService.executeCommand('bare.openExtensions');
    });

    this.node.querySelector('#bare-btn-pinout')?.addEventListener('click', () => {
      this.commandService.executeCommand('bare.openPinoutPanel');
    });

    this.node.querySelector('#bare-btn-erase')?.addEventListener('click', () =>
      withLoading('bare-btn-erase', async () => {
        const port = this.getPort();
        try {
          const msg = await this.bareService.espErase(port);
          this.setOutput('ok', msg);
        } catch (e) {
          this.setOutput('err', String(e));
        }
      })
    );
  }
}

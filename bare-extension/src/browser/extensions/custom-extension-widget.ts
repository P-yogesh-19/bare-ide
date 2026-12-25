import { inject, injectable, postConstruct } from 'inversify';
import { BaseWidget, Message } from '@theia/core/lib/browser';
import {
  buildLaunchBlobUrl,
  CustomExtensionRecord,
  CustomExtensionStore,
} from './custom-extension-store';

export const BareCustomExtensionOptions = Symbol('BareCustomExtensionOptions');
export interface BareCustomExtensionOptions {
  extId: string;
}

@injectable()
export class BareCustomExtensionWidget extends BaseWidget {
  static readonly ID = 'bare-custom-extension-widget';

  @inject(CustomExtensionStore)
  protected readonly store!: CustomExtensionStore;

  @inject(BareCustomExtensionOptions)
  protected readonly options!: BareCustomExtensionOptions;

  private cleanupBlob: (() => void) | undefined;

  @postConstruct()
  protected init(): void {
    this.id = `${BareCustomExtensionWidget.ID}:${this.options.extId}`;
    this.title.label = 'Custom Extension';
    this.title.caption = 'Custom Bare-IDE Extension';
    this.title.closable = true;
    this.title.iconClass = 'fa fa-puzzle-piece';
    this.addClass('cb-host');
    void this.loadAndRender();
  }

  dispose(): void {
    if (this.cleanupBlob) {
      this.cleanupBlob();
      this.cleanupBlob = undefined;
    }
    super.dispose();
  }

  protected onActivateRequest(msg: Message): void {
    super.onActivateRequest(msg);
    this.node.focus();
  }

  private async loadAndRender(): Promise<void> {
    const record = await this.store.getById(this.options.extId);
    if (!record) {
      this.node.innerHTML =
        '<div style="padding:20px;font-family:Consolas,monospace;">Custom extension not found or was uninstalled.</div>';
      return;
    }
    this.title.label = record.metadata.name;
    this.title.caption = `${record.metadata.name} v${record.metadata.version} (Custom Add-On)`;
    this.renderRecord(record);
  }

  private renderRecord(record: CustomExtensionRecord): void {
    if (this.cleanupBlob) {
      this.cleanupBlob();
      this.cleanupBlob = undefined;
    }

    this.node.style.position = 'relative';
    this.node.style.display = 'flex';
    this.node.style.flexDirection = 'column';
    this.node.style.width = '100%';
    this.node.style.height = '100%';
    this.node.style.minWidth = '0';
    this.node.style.minHeight = '0';
    this.node.style.overflow = 'hidden';

    const box = document.createElement('div');
    box.style.display = 'flex';
    box.style.flexDirection = 'column';
    box.style.flex = '1 1 auto';
    box.style.width = '100%';
    box.style.height = '100%';
    box.style.minWidth = '0';
    box.style.minHeight = '0';
    box.style.background = '#f7f3e8';

    const bar = document.createElement('div');
    bar.style.display = 'flex';
    bar.style.justifyContent = 'space-between';
    bar.style.alignItems = 'center';
    bar.style.flex = '0 0 auto';
    bar.style.padding = '3px 8px';
    bar.style.borderBottom = '1px solid #d8cfbc';
    bar.style.background = '#f1ebdd';
    bar.style.fontFamily = '"IBM Plex Mono", Consolas, monospace';
    bar.style.fontSize = '11px';
    bar.style.color = '#1f2a37';

    const info = document.createElement('span');
    info.textContent = `${record.metadata.name} · v${record.metadata.version} (Custom)`;

    const controls = document.createElement('div');
    controls.style.display = 'flex';
    controls.style.gap = '6px';

    const mkBtn = (label: string): HTMLButtonElement => {
      const b = document.createElement('button');
      b.textContent = label;
      b.style.padding = '2px 10px';
      b.style.border = '1px solid #b9b2a0';
      b.style.background = '#f7f3e8';
      b.style.color = '#1f2a37';
      b.style.cursor = 'pointer';
      b.style.fontFamily = 'inherit';
      b.style.fontSize = '11px';
      return b;
    };

    const reloadBtn = mkBtn('Reload');
    const fullBtn = mkBtn('Full screen');
    controls.appendChild(reloadBtn);
    controls.appendChild(fullBtn);
    bar.appendChild(info);
    bar.appendChild(controls);

    const frame = document.createElement('iframe');
    frame.title = record.metadata.name;
    frame.setAttribute('sandbox', 'allow-scripts allow-forms allow-modals allow-downloads allow-popups');
    frame.style.flex = '1 1 auto';
    frame.style.width = '100%';
    frame.style.height = '100%';
    frame.style.minWidth = '0';
    frame.style.minHeight = '0';
    frame.style.border = '0';
    frame.style.display = 'block';

    const launch = buildLaunchBlobUrl(record);
    this.cleanupBlob = launch.revoke;
    frame.src = launch.url;

    reloadBtn.onclick = () => {
      void this.loadAndRender();
    };

    fullBtn.onclick = () => {
      const full = box.classList.toggle('cb-full');
      if (full) {
        box.style.position = 'fixed';
        box.style.inset = '0';
        box.style.zIndex = '9999';
      } else {
        box.style.position = '';
        box.style.inset = '';
        box.style.zIndex = '';
      }
      fullBtn.textContent = full ? 'Exit full screen' : 'Full screen';
      setTimeout(() => {
        try {
          frame.contentWindow?.dispatchEvent(new Event('resize'));
        } catch {
          // Ignore unloaded frame
        }
      }, 50);
    };

    box.appendChild(bar);
    box.appendChild(frame);
    this.node.replaceChildren(box);
  }
}

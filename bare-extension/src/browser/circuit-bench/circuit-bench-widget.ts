import { injectable, postConstruct } from 'inversify';
import { BaseWidget, Message } from '@theia/core/lib/browser';

@injectable()
export class BareCircuitBenchWidget extends BaseWidget {
  static readonly ID = 'bare-circuit-bench-widget';
  static readonly LABEL = 'Circuit Bench';

  @postConstruct()
  protected init(): void {
    this.id = BareCircuitBenchWidget.ID;
    this.title.label = BareCircuitBenchWidget.LABEL;
    this.title.caption = 'Circuit Bench — Offline Circuit Design & Simulation';
    this.title.closable = true;
    this.title.iconClass = 'fa fa-sitemap';
    this.addClass('cb-host');
    this.render();
  }

  protected onActivateRequest(msg: Message): void {
    super.onActivateRequest(msg);
    this.node.focus();
  }

  private render(): void {
    this.node.style.position = 'relative';
    this.node.style.display = 'flex';
    this.node.style.flexDirection = 'column';
    this.node.style.width = '100%';
    this.node.style.height = '100%';
    this.node.style.minWidth = '0';
    this.node.style.minHeight = '0';
    this.node.style.overflow = 'hidden';

    const box = document.createElement('div');
    box.className = 'cb-box';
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
    bar.style.justifyContent = 'flex-end';
    bar.style.alignItems = 'center';
    bar.style.flex = '0 0 auto';
    bar.style.padding = '3px 6px';
    bar.style.borderBottom = '1px solid #d8cfbc';
    bar.style.background = '#f1ebdd';

    const btn = document.createElement('button');
    btn.className = 'cb-full-btn';
    btn.textContent = 'Full screen';
    btn.style.padding = '2px 10px';
    btn.style.border = '1px solid #b9b2a0';
    btn.style.background = '#f7f3e8';
    btn.style.color = '#1f2a37';
    btn.style.cursor = 'pointer';
    btn.style.fontFamily = '"IBM Plex Mono", Consolas, monospace';
    btn.style.fontSize = '11px';

    const frame = document.createElement('iframe');
    frame.className = 'cb-frame';
    frame.title = 'Circuit Bench';
    frame.src = './circuit-bench.html';
    frame.style.flex = '1 1 auto';
    frame.style.width = '100%';
    frame.style.height = '100%';
    frame.style.minWidth = '0';
    frame.style.minHeight = '0';
    frame.style.border = '0';
    frame.style.display = 'block';

    btn.onclick = () => {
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
      btn.textContent = full ? 'Exit full screen' : 'Full screen';
      setTimeout(() => {
        try {
          frame.contentWindow?.dispatchEvent(new Event('resize'));
        } catch {
          // Ignore cross-origin/unloaded frame
        }
      }, 50);
    };

    bar.appendChild(btn);
    box.appendChild(bar);
    box.appendChild(frame);
    this.node.replaceChildren(box);
  }
}

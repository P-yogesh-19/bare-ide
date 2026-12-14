import { inject, injectable, postConstruct } from 'inversify';
import { MessageService } from '@theia/core';
import { BaseWidget, Message } from '@theia/core/lib/browser';
import {
  BoardViewMode,
  FilterKind,
  renderBoardDiagramSvg,
} from './board-template';
import {
  BOARD_PINOUTS,
  BoardPinInfo,
  BoardPinoutSpec,
  PinCategory,
} from './pinout-data';

const FILTER_LABELS: { id: FilterKind; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'power', label: 'Power' },
  { id: 'digital', label: 'Digital' },
  { id: 'analog', label: 'Analog' },
  { id: 'pwm', label: 'PWM' },
  { id: 'comm', label: 'I2C / SPI / UART' },
];

const CATEGORY_LABELS: Record<PinCategory, string> = {
  power: 'Power',
  digital: 'Digital',
  analog: 'Analog',
  pwm: 'PWM',
  comm: 'Comm',
};

@injectable()
export class BarePinoutWidget extends BaseWidget {
  static readonly ID = 'bare-pinout-widget';
  static readonly LABEL = 'Pinout Reference';

  @inject(MessageService)
  protected readonly messageService!: MessageService;

  private selectedBoardId = BOARD_PINOUTS[0].id;
  private activeFilter: FilterKind = 'all';
  private viewMode: BoardViewMode = 'pinout';
  private zoomPct = 100;
  private pinSearch = '';
  private selectedPinName: string | undefined;

  @postConstruct()
  protected init(): void {
    this.id = BarePinoutWidget.ID;
    this.title.label = BarePinoutWidget.LABEL;
    this.title.caption = 'Pinout & Board Reference Panel';
    this.title.closable = true;
    this.title.iconClass = 'fa fa-microchip';
    this.addClass('bare-pinout-panel');
    this.render();
  }

  protected onActivateRequest(msg: Message): void {
    super.onActivateRequest(msg);
    this.node.focus();
  }

  private getBoard(): BoardPinoutSpec {
    return (
      BOARD_PINOUTS.find((b) => b.id === this.selectedBoardId) ??
      BOARD_PINOUTS[0]
    );
  }

  private getFilteredPins(board: BoardPinoutSpec): BoardPinInfo[] {
    const q = this.pinSearch.trim().toLowerCase();
    return board.pins.filter((p) => {
      if (this.activeFilter !== 'all') {
        if (this.activeFilter === 'pwm') {
          if (
            p.category !== 'pwm' &&
            !p.functions.some((f) => f.includes('PWM'))
          ) {
            return false;
          }
        } else if (this.activeFilter === 'comm') {
          if (
            p.category !== 'comm' &&
            !p.functions.some((f) =>
              /SDA|SCL|RX|TX|MOSI|MISO|SCK|SS|UART|SPI|I2C/i.test(f)
            )
          ) {
            return false;
          }
        } else if (p.category !== this.activeFilter) {
          return false;
        }
      }
      if (!q) {
        return true;
      }
      return (
        p.pin.toLowerCase().includes(q) ||
        (p.mcuPin?.toLowerCase().includes(q) ?? false) ||
        p.functions.some((f) => f.toLowerCase().includes(q)) ||
        p.notes.toLowerCase().includes(q)
      );
    });
  }

  private formatPinoutForCopy(
    board: BoardPinoutSpec,
    pins: BoardPinInfo[]
  ): string {
    const header = `${board.name} (${board.mcu}, ${board.voltage}, Flash ${board.flash}, SRAM ${board.sram}, ${board.clock})`;
    const lines = pins.map(
      (p) =>
        `${p.pin.padEnd(10)} | ${(p.mcuPin ?? '-').padEnd(6)} | ${p.functions.join(', ')} | ${p.notes}`
    );
    return `${header}\n${'-'.repeat(header.length)}\n${lines.join('\n')}`;
  }

  private setZoom(nextPct: number): void {
    this.zoomPct = Math.max(50, Math.min(250, nextPct));
    const stage = this.node.querySelector('#bare-pinout-stage') as HTMLElement | null;
    const label = this.node.querySelector('#bare-zoom-label');
    const slider = this.node.querySelector('#bare-zoom-slider') as HTMLInputElement | null;
    if (stage) {
      stage.style.width = `${this.zoomPct}%`;
    }
    if (label) {
      label.textContent = `${this.zoomPct}%`;
    }
    if (slider) {
      slider.value = String(this.zoomPct);
    }
  }

  private render(): void {
    const board = this.getBoard();
    const filteredPins = this.getFilteredPins(board);

    const selectedPin =
      board.pins.find((p) => p.pin === this.selectedPinName) ??
      filteredPins[0];
    if (selectedPin) {
      this.selectedPinName = selectedPin.pin;
    }

    const boardOptions = BOARD_PINOUTS.map(
      (b) =>
        `<option value="${b.id}" ${
          b.id === board.id ? 'selected' : ''
        }>${this.escapeHtml(b.name)}</option>`
    ).join('');

    const filterPills = FILTER_LABELS.map(
      (f) =>
        `<button class="bare-pin-filter ${
          this.activeFilter === f.id ? 'is-active' : ''
        }" data-filter="${f.id}">${this.escapeHtml(f.label)}</button>`
    ).join('');

    const diagramMarkup = renderBoardDiagramSvg(
      board,
      this.activeFilter,
      selectedPin?.pin,
      this.viewMode
    );

    const tableRows = filteredPins
      .map(
        (p) => `
          <tr class="bare-pin-row ${selectedPin?.pin === p.pin ? 'is-selected' : ''}" data-pin="${this.escapeHtml(p.pin)}">
            <td class="bare-pin-cell-name">
              <span class="bare-pin-dot cat-${p.category}"></span>
              <strong>${this.escapeHtml(p.pin)}</strong>
              ${p.mcuPin ? `<span class="bare-pin-mcu">(${this.escapeHtml(p.mcuPin)})</span>` : ''}
            </td>
            <td><span class="bare-cat-tag cat-${p.category}">${CATEGORY_LABELS[p.category]}</span></td>
            <td class="bare-pin-cell-fn">${this.escapeHtml(p.functions.join(' · '))}</td>
            <td class="bare-pin-cell-notes">${this.escapeHtml(p.notes)}</td>
          </tr>
        `
      )
      .join('');

    this.node.innerHTML = `
      <div class="bare-pinout-header">
        <span class="bare-ide-title">PINOUT &amp; BOARD REFERENCE</span>
        <select id="bare-pinout-board" class="bare-pinout-select">${boardOptions}</select>
      </div>

      <div class="bare-pinout-specs">
        <div class="bare-spec-card"><span class="bare-spec-k">MCU</span><span class="bare-spec-v">${this.escapeHtml(board.mcu)}</span></div>
        <div class="bare-spec-card"><span class="bare-spec-k">LOGIC</span><span class="bare-spec-v">${this.escapeHtml(board.voltage)}</span></div>
        <div class="bare-spec-card"><span class="bare-spec-k">FLASH / RAM</span><span class="bare-spec-v">${this.escapeHtml(board.flash)} / ${this.escapeHtml(board.sram)}</span></div>
        <div class="bare-spec-card"><span class="bare-spec-k">CLOCK</span><span class="bare-spec-v">${this.escapeHtml(board.clock)}</span></div>
      </div>

      <div class="bare-pinout-toolbar">
        <div class="bare-view-toggle">
          <button class="bare-pin-filter ${this.viewMode === 'pinout' ? 'is-active' : ''}" data-view="pinout">Pinout Diagram</button>
          <button class="bare-pin-filter ${this.viewMode === 'photo' ? 'is-active' : ''}" data-view="photo">Board Photo</button>
        </div>
        <div class="bare-zoom-controls">
          <button class="bare-zoom-btn" id="bare-zoom-out" title="Zoom Out">-</button>
          <input id="bare-zoom-slider" class="bare-zoom-slider" type="range" min="50" max="250" step="10" value="${this.zoomPct}" />
          <button class="bare-zoom-btn" id="bare-zoom-in" title="Zoom In">+</button>
          <button class="bare-zoom-btn" id="bare-zoom-reset" title="Reset to Fit"><span id="bare-zoom-label">${this.zoomPct}%</span></button>
        </div>
      </div>

      <div class="bare-pinout-svg-wrap" id="bare-pinout-viewport">
        <div id="bare-pinout-stage" class="bare-pinout-stage" style="width:${this.zoomPct}%;">
          ${diagramMarkup}
        </div>
      </div>

      ${
        selectedPin
          ? `
        <div class="bare-selected-pin">
          <div class="bare-selected-pin-title">
            <span class="bare-pin-dot cat-${selectedPin.category}"></span>
            <strong>${this.escapeHtml(selectedPin.pin)}</strong>
            ${selectedPin.mcuPin ? `<span class="bare-selected-pin-mcu">[${this.escapeHtml(selectedPin.mcuPin)}]</span>` : ''}
            <span class="bare-cat-tag cat-${selectedPin.category}">${CATEGORY_LABELS[selectedPin.category]}</span>
            <span class="bare-selected-pin-fns">${this.escapeHtml(selectedPin.functions.join(' · '))}</span>
          </div>
          <div class="bare-selected-pin-notes">${this.escapeHtml(selectedPin.notes)}</div>
        </div>
      `
          : ''
      }

      <div class="bare-pinout-filters">${filterPills}</div>

      <div class="bare-pinout-table-head">
        <input
          id="bare-pin-search"
          class="bare-ext-search bare-pin-search"
          type="text"
          placeholder="Search pin, function, or description (e.g. PWM, I2C, A4, 3.3V)..."
          value="${this.escapeHtml(this.pinSearch)}"
        />
        <button class="bare-ide-btn bare-copy-pinout-btn" id="bare-copy-pinout">Copy Pinout</button>
      </div>
      <div class="bare-pinout-table-wrap">
        <table class="bare-pinout-table">
          <thead>
            <tr><th>Pin</th><th>Type</th><th>Functions</th><th>Description &amp; Notes</th></tr>
          </thead>
          <tbody>${tableRows || '<tr><td colspan="4" style="padding:12px;text-align:center;opacity:0.7;">No pins match your filter.</td></tr>'}</tbody>
        </table>
      </div>
    `;

    this.bindEvents(board, filteredPins);
  }

  private bindEvents(board: BoardPinoutSpec, filteredPins: BoardPinInfo[]): void {
    const select = this.node.querySelector('#bare-pinout-board') as HTMLSelectElement | null;
    select?.addEventListener('change', () => {
      this.selectedBoardId = select.value;
      this.selectedPinName = undefined;
      this.render();
    });

    this.node.querySelectorAll<HTMLElement>('[data-view]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const mode = btn.dataset.view as BoardViewMode | undefined;
        if (mode) {
          this.viewMode = mode;
          this.render();
        }
      });
    });

    this.node.querySelector('#bare-zoom-out')?.addEventListener('click', () => {
      this.setZoom(this.zoomPct - 20);
    });
    this.node.querySelector('#bare-zoom-in')?.addEventListener('click', () => {
      this.setZoom(this.zoomPct + 20);
    });
    this.node.querySelector('#bare-zoom-reset')?.addEventListener('click', () => {
      this.setZoom(100);
    });
    const slider = this.node.querySelector('#bare-zoom-slider') as HTMLInputElement | null;
    slider?.addEventListener('input', () => {
      this.setZoom(Number(slider.value));
    });
    const viewport = this.node.querySelector('#bare-pinout-viewport') as HTMLElement | null;
    viewport?.addEventListener('wheel', (e) => {
      if (e.ctrlKey || e.shiftKey) {
        e.preventDefault();
        this.setZoom(this.zoomPct + (e.deltaY < 0 ? 15 : -15));
      }
    });

    this.node.querySelectorAll<HTMLElement>('[data-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const filter = btn.dataset.filter as FilterKind | undefined;
        if (filter) {
          this.activeFilter = filter;
          this.render();
        }
      });
    });

    const searchInput = this.node.querySelector('#bare-pin-search') as HTMLInputElement | null;
    searchInput?.addEventListener('input', () => {
      this.pinSearch = searchInput.value;
      this.render();
      const refocused = this.node.querySelector('#bare-pin-search') as HTMLInputElement | null;
      if (refocused) {
        refocused.focus();
        refocused.setSelectionRange(this.pinSearch.length, this.pinSearch.length);
      }
    });

    this.node.querySelectorAll<HTMLElement>('[data-pin]').forEach((el) => {
      el.addEventListener('click', () => {
        const pin = el.dataset.pin;
        if (pin) {
          this.selectedPinName = pin;
          this.render();
        }
      });
    });

    const copyBtn = this.node.querySelector('#bare-copy-pinout') as HTMLButtonElement | null;
    copyBtn?.addEventListener('click', async () => {
      const text = this.formatPinoutForCopy(board, filteredPins);
      try {
        await navigator.clipboard.writeText(text);
        copyBtn.textContent = 'Copied!';
        setTimeout(() => {
          copyBtn.textContent = 'Copy Pinout';
        }, 1800);
      } catch {
        this.messageService.info('Pinout copied.');
      }
    });
  }

  private escapeHtml(str: string): string {
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }
}

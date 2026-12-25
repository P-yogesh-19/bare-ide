import { inject, injectable, postConstruct } from 'inversify';
import { CommandService, MessageService } from '@theia/core';
import { BaseWidget, Message } from '@theia/core/lib/browser';
import {
  BareExtensionMetadata,
  BareExtensionRegistry,
} from './extension-registry';
import {
  CustomExtensionStore,
  downloadStarterTemplate,
} from './custom-extension-store';

type DetailTab = 'about' | 'boards' | 'permissions';

@injectable()
export class BareExtensionsWidget extends BaseWidget {
  static readonly ID = 'bare-extensions-widget';
  static readonly LABEL = 'Extensions';

  @inject(BareExtensionRegistry)
  protected readonly registry!: BareExtensionRegistry;

  @inject(CustomExtensionStore)
  protected readonly customStore!: CustomExtensionStore;

  @inject(CommandService)
  protected readonly commandService!: CommandService;

  @inject(MessageService)
  protected readonly messageService!: MessageService;

  private searchQuery = '';
  private selectedId = 'circuit-bench';
  private activeTab: DetailTab = 'about';
  private installingId: string | undefined;
  private showAddCustom = false;
  private addCustomError = '';

  @postConstruct()
  protected init(): void {
    this.id = BareExtensionsWidget.ID;
    this.title.label = BareExtensionsWidget.LABEL;
    this.title.caption = 'Bare-IDE Extensions & Add-ons';
    this.title.closable = true;
    this.title.iconClass = 'fa fa-th-large';
    this.addClass('bare-extensions-panel');

    this.registry.onDidChange(() => this.render());
    this.render();
  }

  protected onActivateRequest(msg: Message): void {
    super.onActivateRequest(msg);
    this.node.focus();
  }

  private getFilteredExtensions(): BareExtensionMetadata[] {
    const q = this.searchQuery.trim().toLowerCase();
    const all = this.registry.getAll();
    if (!q) {
      return all;
    }
    return all.filter(
      (ext) =>
        ext.name.toLowerCase().includes(q) ||
        ext.shortDescription.toLowerCase().includes(q) ||
        ext.supportedBoards.some((b) => b.toLowerCase().includes(q))
    );
  }

  private async handleInstall(ext: BareExtensionMetadata): Promise<void> {
    this.installingId = ext.id;
    this.render();
    await new Promise((r) => setTimeout(r, 450));
    await this.registry.install(ext.id);
    this.installingId = undefined;
    this.render();
    this.messageService.info(`${ext.name} v${ext.version} installed.`);
    if (ext.openCommandId) {
      void this.commandService.executeCommand(ext.openCommandId);
    }
  }

  private async openExtensionPanel(ext: BareExtensionMetadata): Promise<void> {
    if (ext.isCustom) {
      await this.commandService.executeCommand('bare.ext.custom.open', ext.id);
      return;
    }
    if (ext.openCommandId) {
      await this.commandService.executeCommand(ext.openCommandId);
    }
  }

  private async handleCustomImport(files: FileList | File[]): Promise<void> {
    this.addCustomError = '';
    try {
      const record = await this.customStore.importFromFileList(files);
      await this.registry.addCustomExtension(record);
      this.selectedId = record.id;
      this.showAddCustom = false;
      this.render();
      this.messageService.info(
        `Custom extension "${record.metadata.name}" v${record.metadata.version} added to workspace.`
      );
      await this.openExtensionPanel({ ...record.metadata, isCustom: true });
    } catch (err) {
      this.addCustomError = err instanceof Error ? err.message : String(err);
      this.render();
    }
  }

  private render(): void {
    const filtered = this.getFilteredExtensions();
    const selected =
      this.registry.getById(this.selectedId) ??
      filtered[0] ??
      this.registry.getAll()[0];
    if (selected) {
      this.selectedId = selected.id;
    }

    const listHtml = filtered
      .map((ext) => {
        const state = this.registry.getState(ext.id);
        const isSelected = selected?.id === ext.id;
        const isInstalling = this.installingId === ext.id;
        const customTag = ext.isCustom
          ? '<span class="bare-ext-badge is-custom">Custom</span>'
          : '';
        const badge = isInstalling
          ? '<span class="bare-ext-badge is-installing">Installing...</span>'
          : state.installed
          ? state.enabled
            ? '<span class="bare-ext-badge is-installed">Installed</span>'
            : '<span class="bare-ext-badge is-disabled">Disabled</span>'
          : `<span class="bare-ext-badge">v${ext.version}</span>`;

        return `
          <div class="bare-ext-item ${isSelected ? 'is-selected' : ''}" data-ext-id="${ext.id}">
            <div class="bare-ext-item-icon">${ext.iconSvg}</div>
            <div class="bare-ext-item-body">
              <div class="bare-ext-item-top">
                <span class="bare-ext-item-name">${this.escapeHtml(ext.name)}</span>
                <span class="bare-ext-badges">${customTag}${badge}</span>
              </div>
              <div class="bare-ext-item-desc">${this.escapeHtml(ext.shortDescription)}</div>
            </div>
          </div>
        `;
      })
      .join('');

    const addCustomHtml = this.showAddCustom
      ? `
        <div class="bare-ext-add-panel" id="bare-ext-dropzone">
          <div class="bare-ext-add-title">ADD CUSTOM EXTENSION</div>
          <div class="bare-ext-add-desc">
            Load your own <code>.barex.zip</code> / <code>.zip</code> package, an unpacked folder with <code>bare-extension.json</code> + <code>index.html</code>, or a standalone <code>.html</code> panel.
          </div>
          <div class="bare-ext-add-btns">
            <button type="button" class="bare-ide-btn bare-ide-btn-primary" id="bare-ext-pick-file">Choose .barex / .zip / .html</button>
            <button type="button" class="bare-ide-btn" id="bare-ext-pick-folder">Choose Folder</button>
            <button type="button" class="bare-ide-btn" id="bare-ext-dl-template">Template .barex.zip</button>
          </div>
          <div class="bare-ext-drop-hint">Or drag &amp; drop a <code>.barex.zip</code> / <code>.zip</code> / <code>.html</code> file here</div>
          ${this.addCustomError ? `<div class="bare-ext-add-err">${this.escapeHtml(this.addCustomError)}</div>` : ''}
          <input type="file" id="bare-ext-file-input" accept=".zip,.barex,.html,.htm,.json" multiple style="display:none" />
          <input type="file" id="bare-ext-folder-input" webkitdirectory directory multiple style="display:none" />
        </div>
      `
      : '';

    const detailHtml = selected ? this.renderDetail(selected) : '';

    this.node.innerHTML = `
      <div class="bare-ext-header">
        <span class="bare-ide-title">BARE-IDE EXTENSIONS</span>
        <div class="bare-ext-header-right">
          <button type="button" class="bare-ext-add-toggle ${this.showAddCustom ? 'is-active' : ''}" id="bare-ext-add-toggle" title="Install your own custom extension (+ Add Custom)">+ Add Custom</button>
          <span class="bare-ext-count">${this.registry.getAll().length} available</span>
        </div>
      </div>
      ${addCustomHtml}
      <div class="bare-ext-search-wrap">
        <input
          id="bare-ext-search"
          class="bare-ext-search"
          type="text"
          placeholder="Search Bare-IDE Extensions..."
          value="${this.escapeHtml(this.searchQuery)}"
        />
      </div>
      <div class="bare-ext-list">${listHtml || '<div class="bare-ext-empty">No extensions match your search.</div>'}</div>
      ${detailHtml}
    `;

    this.bindEvents(selected);
  }

  private renderDetail(ext: BareExtensionMetadata): string {
    const state = this.registry.getState(ext.id);
    const isInstalling = this.installingId === ext.id;

    let actionButtons = '';
    if (isInstalling) {
      actionButtons = `
        <button class="bare-ide-btn bare-ide-btn-primary" disabled>Installing...</button>
        <div class="bare-ext-progress"><div class="bare-ext-progress-bar"></div></div>
      `;
    } else if (!state.installed) {
      actionButtons = `
        <button class="bare-ide-btn bare-ide-btn-primary" id="bare-ext-install-btn">Install</button>
      `;
    } else {
      actionButtons = `
        ${
          (ext.openCommandId || ext.isCustom) && state.enabled
            ? `<button class="bare-ide-btn bare-ide-btn-primary" id="bare-ext-open-btn">Open Panel</button>`
            : ''
        }
        <button class="bare-ide-btn" id="bare-ext-toggle-btn">${state.enabled ? 'Disable' : 'Enable'}</button>
        <button class="bare-ide-btn bare-ide-btn-danger" id="bare-ext-uninstall-btn">Uninstall</button>
      `;
    }

    let tabBody = '';
    if (this.activeTab === 'about') {
      const features = ext.features
        .map((f) => `<li>${this.escapeHtml(f)}</li>`)
        .join('');
      tabBody = `
        <p class="bare-ext-about-text">${this.escapeHtml(ext.description)}</p>
        <div class="bare-ext-subtitle">KEY FEATURES</div>
        <ul class="bare-ext-feature-list">${features}</ul>
      `;
    } else if (this.activeTab === 'boards') {
      const boards = ext.supportedBoards
        .map((b) => `<span class="bare-ext-board-pill">${this.escapeHtml(b)}</span>`)
        .join('');
      tabBody = `
        <div class="bare-ext-subtitle">SUPPORTED BOARDS</div>
        <div class="bare-ext-board-pills">${boards}</div>
      `;
    } else {
      const perms = ext.permissions
        .map((p) => `<li>${this.escapeHtml(p)}</li>`)
        .join('');
      tabBody = `
        <div class="bare-ext-subtitle">PERMISSIONS</div>
        <ul class="bare-ext-feature-list">${perms}</ul>
      `;
    }

    return `
      <div class="bare-ext-detail">
        <div class="bare-ext-detail-head">
          <div class="bare-ext-detail-icon">${ext.iconSvg}</div>
          <div class="bare-ext-detail-meta">
            <div class="bare-ext-detail-title">${this.escapeHtml(ext.name)}</div>
            <div class="bare-ext-detail-sub">${this.escapeHtml(ext.publisher)} · v${ext.version}</div>
          </div>
        </div>
        <div class="bare-ext-actions">${actionButtons}</div>
        <div class="bare-ext-tabs">
          <button class="bare-ext-tab ${this.activeTab === 'about' ? 'is-active' : ''}" data-tab="about">About</button>
          <button class="bare-ext-tab ${this.activeTab === 'boards' ? 'is-active' : ''}" data-tab="boards">Boards</button>
          <button class="bare-ext-tab ${this.activeTab === 'permissions' ? 'is-active' : ''}" data-tab="permissions">Permissions</button>
        </div>
        <div class="bare-ext-tab-body">${tabBody}</div>
      </div>
    `;
  }

  private bindEvents(selected: BareExtensionMetadata | undefined): void {
    const searchInput = this.node.querySelector('#bare-ext-search') as HTMLInputElement | null;
    searchInput?.addEventListener('input', () => {
      this.searchQuery = searchInput.value;
      this.render();
      const refocused = this.node.querySelector('#bare-ext-search') as HTMLInputElement | null;
      if (refocused) {
        refocused.focus();
        refocused.setSelectionRange(this.searchQuery.length, this.searchQuery.length);
      }
    });

    this.node.querySelectorAll<HTMLElement>('.bare-ext-item').forEach((el) => {
      el.addEventListener('click', () => {
        const id = el.dataset.extId;
        if (id) {
          this.selectedId = id;
          this.render();
        }
      });
    });

    this.node.querySelectorAll<HTMLElement>('.bare-ext-tab').forEach((el) => {
      el.addEventListener('click', () => {
        const tab = el.dataset.tab as DetailTab | undefined;
        if (tab) {
          this.activeTab = tab;
          this.render();
        }
      });
    });

    this.node.querySelector('#bare-ext-add-toggle')?.addEventListener('click', () => {
      this.showAddCustom = !this.showAddCustom;
      this.addCustomError = '';
      this.render();
    });

    const fileInput = this.node.querySelector('#bare-ext-file-input') as HTMLInputElement | null;
    const folderInput = this.node.querySelector('#bare-ext-folder-input') as HTMLInputElement | null;

    this.node.querySelector('#bare-ext-pick-file')?.addEventListener('click', () => {
      fileInput?.click();
    });
    this.node.querySelector('#bare-ext-pick-folder')?.addEventListener('click', () => {
      folderInput?.click();
    });
    this.node.querySelector('#bare-ext-dl-template')?.addEventListener('click', () => {
      downloadStarterTemplate();
    });

    fileInput?.addEventListener('change', () => {
      if (fileInput.files && fileInput.files.length > 0) {
        void this.handleCustomImport(fileInput.files);
      }
    });
    folderInput?.addEventListener('change', () => {
      if (folderInput.files && folderInput.files.length > 0) {
        void this.handleCustomImport(folderInput.files);
      }
    });

    const dropzone = this.node.querySelector('#bare-ext-dropzone') as HTMLElement | null;
    if (dropzone) {
      dropzone.addEventListener('dragover', (e) => {
        e.preventDefault();
        dropzone.classList.add('is-drag');
      });
      dropzone.addEventListener('dragleave', () => {
        dropzone.classList.remove('is-drag');
      });
      dropzone.addEventListener('drop', (e) => {
        e.preventDefault();
        dropzone.classList.remove('is-drag');
        if (e.dataTransfer?.files && e.dataTransfer.files.length > 0) {
          void this.handleCustomImport(e.dataTransfer.files);
        }
      });
    }

    if (!selected) {
      return;
    }

    this.node.querySelector('#bare-ext-install-btn')?.addEventListener('click', () => {
      void this.handleInstall(selected);
    });

    this.node.querySelector('#bare-ext-uninstall-btn')?.addEventListener('click', () => {
      void this.registry.uninstall(selected.id);
    });

    this.node.querySelector('#bare-ext-toggle-btn')?.addEventListener('click', () => {
      const cur = this.registry.getState(selected.id);
      this.registry.setEnabled(selected.id, !cur.enabled);
    });

    this.node.querySelector('#bare-ext-open-btn')?.addEventListener('click', () => {
      void this.openExtensionPanel(selected);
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

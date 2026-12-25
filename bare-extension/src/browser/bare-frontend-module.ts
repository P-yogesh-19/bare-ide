import '../../src/browser/style/bare-theme.css';
import { ContainerModule } from 'inversify';
import { CommandContribution, CommandRegistry } from '@theia/core';
import {
  AbstractViewContribution,
  ApplicationShell,
  FrontendApplication,
  FrontendApplicationContribution,
  WebSocketConnectionProvider,
  WidgetFactory,
  WidgetManager,
} from '@theia/core/lib/browser';
import { BARE_SERVICE_PATH, BareService } from '../common/bare-protocol';
import { BareFrontendContribution } from './bare-contribution';
import { BareSidebarWidget } from './bare-sidebar-widget';
import { BareExtensionRegistry } from './extensions/extension-registry';
import { BareExtensionsWidget } from './extensions/extensions-widget';
import { CustomExtensionStore } from './extensions/custom-extension-store';
import {
  BareCustomExtensionOptions,
  BareCustomExtensionWidget,
} from './extensions/custom-extension-widget';
import { BarePinoutWidget } from './pinout/pinout-widget';
import { BareCircuitBenchWidget } from './circuit-bench/circuit-bench-widget';
import { injectable, inject } from 'inversify';

@injectable()
export class BareSidebarViewContribution
  extends AbstractViewContribution<BareSidebarWidget>
  implements FrontendApplicationContribution
{
  constructor() {
    super({
      widgetId: BareSidebarWidget.ID,
      widgetName: BareSidebarWidget.LABEL,
      defaultWidgetOptions: { area: 'left', rank: 1 },
      toggleCommandId: 'bare.toggleSidebar',
    });
  }

  async onStart(_app: FrontendApplication): Promise<void> {
    await this.openView({ activate: false, reveal: false });
  }
}

@injectable()
export class BareCircuitBenchViewContribution
  extends AbstractViewContribution<BareCircuitBenchWidget>
  implements FrontendApplicationContribution
{
  constructor() {
    super({
      widgetId: BareCircuitBenchWidget.ID,
      widgetName: BareCircuitBenchWidget.LABEL,
      defaultWidgetOptions: { area: 'main' },
      toggleCommandId: 'bare.ext.circuit-bench.open',
    });
  }

  async onStart(): Promise<void> {
    this.mountActivityBarIcon();
    setTimeout(() => this.mountActivityBarIcon(), 600);
    setTimeout(() => this.mountActivityBarIcon(), 1800);
  }

  private mountActivityBarIcon(): void {
    if (typeof document === 'undefined') {
      return;
    }
    if (document.getElementById('bare-cb-activity-btn')) {
      return;
    }
    const barContent = document.querySelector(
      '#theia-left-content-panel .p-TabBar-content'
    );
    if (!barContent) {
      return;
    }
    const item = document.createElement('li');
    item.id = 'bare-cb-activity-btn';
    item.className = 'p-TabBar-tab';
    item.title = 'Circuit Bench — Offline Circuit Simulator';
    item.setAttribute('role', 'tab');
    item.setAttribute('aria-label', 'Circuit Bench');
    item.style.cursor = 'pointer';
    item.style.display = 'flex';
    item.style.alignItems = 'center';
    item.style.justifyContent = 'center';
    item.innerHTML =
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="square" stroke-linejoin="miter" aria-hidden="true">' +
      '<rect x="2" y="2" width="20" height="20"/>' +
      '<path d="M4 12h4l1.5-5 3 10 2.5-10 1.5 5H20"/>' +
      '</svg>';
    item.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      void this.openView({ activate: true, reveal: true });
    });
    barContent.appendChild(item);
  }
}

@injectable()
export class BareExtensionsViewContribution
  extends AbstractViewContribution<BareExtensionsWidget>
  implements FrontendApplicationContribution
{
  constructor() {
    super({
      widgetId: BareExtensionsWidget.ID,
      widgetName: BareExtensionsWidget.LABEL,
      defaultWidgetOptions: { area: 'left', rank: 2 },
      toggleCommandId: 'bare.openExtensions',
    });
  }

  async onStart(): Promise<void> {
    await this.openView({ activate: false, reveal: false });
  }
}

@injectable()
export class BarePinoutViewContribution
  extends AbstractViewContribution<BarePinoutWidget>
  implements FrontendApplicationContribution
{
  @inject(BareExtensionRegistry)
  protected readonly registry!: BareExtensionRegistry;

  constructor() {
    super({
      widgetId: BarePinoutWidget.ID,
      widgetName: BarePinoutWidget.LABEL,
      defaultWidgetOptions: { area: 'right', rank: 1 },
      toggleCommandId: 'bare.openPinoutPanel',
    });
  }

  async onStart(): Promise<void> {
    if (this.registry.isEnabled('pinout-reference')) {
      await this.openView({ activate: false, reveal: false });
    }
  }
}

@injectable()
export class BareCustomExtensionContribution implements CommandContribution {
  @inject(WidgetManager)
  protected readonly widgetManager!: WidgetManager;

  @inject(ApplicationShell)
  protected readonly shell!: ApplicationShell;

  registerCommands(registry: CommandRegistry): void {
    registry.registerCommand(
      { id: 'bare.ext.custom.open', label: 'Bare-IDE: Open Custom Extension' },
      {
        execute: async (extId?: string) => {
          if (!extId) {
            return;
          }
          const widget = await this.widgetManager.getOrCreateWidget<BareCustomExtensionWidget>(
            BareCustomExtensionWidget.ID,
            { extId }
          );
          if (!widget.isAttached) {
            await this.shell.addWidget(widget, { area: 'main' });
          }
          await this.shell.activateWidget(widget.id);
        },
      }
    );
  }
}

export default new ContainerModule((bind) => {
  bind(BareService)
    .toDynamicValue((ctx) =>
      ctx.container.get(WebSocketConnectionProvider).createProxy<BareService>(BARE_SERVICE_PATH)
    )
    .inSingletonScope();

  bind(CustomExtensionStore).toSelf().inSingletonScope();
  bind(BareExtensionRegistry).toSelf().inSingletonScope();

  bind(BareCustomExtensionContribution).toSelf().inSingletonScope();
  bind(CommandContribution).toService(BareCustomExtensionContribution);

  bind(WidgetFactory)
    .toDynamicValue((ctx) => ({
      id: BareCustomExtensionWidget.ID,
      createWidget: (options: BareCustomExtensionOptions) => {
        const child = ctx.container.createChild();
        child.bind(BareCustomExtensionOptions).toConstantValue(options);
        child.bind(BareCustomExtensionWidget).toSelf();
        return child.get(BareCustomExtensionWidget);
      },
    }))
    .inSingletonScope();

  bind(BareFrontendContribution).toSelf().inSingletonScope();
  bind(CommandContribution).toService(BareFrontendContribution);

  bind(BareSidebarWidget).toSelf();
  bind(WidgetFactory)
    .toDynamicValue((ctx) => ({
      id: BareSidebarWidget.ID,
      createWidget: () => ctx.container.get(BareSidebarWidget),
    }))
    .inSingletonScope();

  bind(BareSidebarViewContribution).toSelf().inSingletonScope();
  bind(FrontendApplicationContribution).toService(BareSidebarViewContribution);

  bind(BareExtensionsWidget).toSelf();
  bind(WidgetFactory)
    .toDynamicValue((ctx) => ({
      id: BareExtensionsWidget.ID,
      createWidget: () => ctx.container.get(BareExtensionsWidget),
    }))
    .inSingletonScope();
  bind(BareExtensionsViewContribution).toSelf().inSingletonScope();
  bind(CommandContribution).toService(BareExtensionsViewContribution);
  bind(FrontendApplicationContribution).toService(BareExtensionsViewContribution);

  bind(BarePinoutWidget).toSelf();
  bind(WidgetFactory)
    .toDynamicValue((ctx) => ({
      id: BarePinoutWidget.ID,
      createWidget: () => ctx.container.get(BarePinoutWidget),
    }))
    .inSingletonScope();
  bind(BarePinoutViewContribution).toSelf().inSingletonScope();
  bind(CommandContribution).toService(BarePinoutViewContribution);
  bind(FrontendApplicationContribution).toService(BarePinoutViewContribution);

  bind(BareCircuitBenchWidget).toSelf();
  bind(WidgetFactory)
    .toDynamicValue((ctx) => ({
      id: BareCircuitBenchWidget.ID,
      createWidget: () => ctx.container.get(BareCircuitBenchWidget),
    }))
    .inSingletonScope();
  bind(BareCircuitBenchViewContribution).toSelf().inSingletonScope();
  bind(CommandContribution).toService(BareCircuitBenchViewContribution);
  bind(FrontendApplicationContribution).toService(BareCircuitBenchViewContribution);
});

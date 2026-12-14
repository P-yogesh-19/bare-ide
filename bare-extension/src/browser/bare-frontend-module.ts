import '../../src/browser/style/bare-theme.css';
import { ContainerModule } from 'inversify';
import { CommandContribution } from '@theia/core';
import {
  AbstractViewContribution,
  FrontendApplication,
  FrontendApplicationContribution,
  WebSocketConnectionProvider,
  WidgetFactory,
} from '@theia/core/lib/browser';
import { BARE_SERVICE_PATH, BareService } from '../common/bare-protocol';
import { BareFrontendContribution } from './bare-contribution';
import { BareSidebarWidget } from './bare-sidebar-widget';
import { BareExtensionRegistry } from './extensions/extension-registry';
import { BareExtensionsWidget } from './extensions/extensions-widget';
import { BarePinoutWidget } from './pinout/pinout-widget';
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

  async onStart(app: FrontendApplication): Promise<void> {
    await this.openView({ activate: true, reveal: true });
    setTimeout(() => {
      this.openView({ activate: true, reveal: true });
      app.shell.expandPanel('left');
    }, 350);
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

export default new ContainerModule((bind) => {
  bind(BareService)
    .toDynamicValue((ctx) =>
      ctx.container.get(WebSocketConnectionProvider).createProxy<BareService>(BARE_SERVICE_PATH)
    )
    .inSingletonScope();

  bind(BareExtensionRegistry).toSelf().inSingletonScope();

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
});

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
import { injectable } from 'inversify';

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

export default new ContainerModule((bind) => {
  bind(BareService)
    .toDynamicValue((ctx) =>
      ctx.container.get(WebSocketConnectionProvider).createProxy<BareService>(BARE_SERVICE_PATH)
    )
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
});

import { ContainerModule } from 'inversify';
import { ConnectionHandler, JsonRpcConnectionHandler } from '@theia/core/lib/common/messaging';
import { BARE_SERVICE_PATH, BareService } from '../common/bare-protocol';
import { FastbuildServiceImpl } from './fastbuild-service';

export default new ContainerModule((bind) => {
  bind(FastbuildServiceImpl).toSelf().inSingletonScope();
  bind(BareService).toService(FastbuildServiceImpl);
  bind(ConnectionHandler)
    .toDynamicValue((ctx) =>
      new JsonRpcConnectionHandler(BARE_SERVICE_PATH, () => ctx.container.get(BareService))
    )
    .inSingletonScope();
});

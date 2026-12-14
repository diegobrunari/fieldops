import { Global, Module } from '@nestjs/common';
import { Clock, SystemClock } from './application/clock';
import { LiveEvents } from './application/live-events';
import { HealthResolver } from './presentation/health.resolver';
import { LiveResolver, PubSubLiveEvents } from './presentation/live.resolver';

/** Provedores transversais disponíveis para todos os contextos. */
@Global()
@Module({
  providers: [
    HealthResolver,
    LiveResolver,
    PubSubLiveEvents,
    { provide: LiveEvents, useExisting: PubSubLiveEvents },
    { provide: Clock, useClass: SystemClock },
  ],
  exports: [Clock, LiveEvents],
})
export class SharedModule {}

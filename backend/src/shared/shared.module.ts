import { Global, Module } from '@nestjs/common';
import { Clock, SystemClock } from './application/clock';
import { HealthResolver } from './presentation/health.resolver';

/** Provedores transversais disponíveis para todos os contextos. */
@Global()
@Module({
  providers: [HealthResolver, { provide: Clock, useClass: SystemClock }],
  exports: [Clock],
})
export class SharedModule {}

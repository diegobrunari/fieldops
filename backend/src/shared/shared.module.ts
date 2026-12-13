import { Global, Module } from '@nestjs/common';
import { Clock, SystemClock } from './application/clock';
import { HealthController } from './presentation/health.controller';

/** Provedores transversais disponíveis para todos os contextos. */
@Global()
@Module({
  controllers: [HealthController],
  providers: [{ provide: Clock, useClass: SystemClock }],
  exports: [Clock],
})
export class SharedModule {}

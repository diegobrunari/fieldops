import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CustomersModule } from '../customers/customers.module';
import { WorkforceModule } from '../workforce/workforce.module';
import { ServiceOrderReadModel } from './application/read-model';
import {
  ServiceOrderCommands,
  ServiceOrderQueries,
} from './application/use-cases';
import { ServiceOrderRepository } from './domain/service-order.repository';
import {
  ServiceOrderHistoryOrmEntity,
  ServiceOrderOrmEntity,
} from './infrastructure/service-order.orm-entities';
import { TypeOrmServiceOrderReadModel } from './infrastructure/typeorm-service-order.read-model';
import { TypeOrmServiceOrderRepository } from './infrastructure/typeorm-service-order.repository';
import { ServiceOrdersController } from './presentation/service-orders.controller';

/** Ordens de serviço: o núcleo do sistema. */
@Module({
  imports: [
    TypeOrmModule.forFeature([
      ServiceOrderOrmEntity,
      ServiceOrderHistoryOrmEntity,
    ]),
    CustomersModule,
    WorkforceModule,
  ],
  controllers: [ServiceOrdersController],
  providers: [
    {
      provide: ServiceOrderRepository,
      useClass: TypeOrmServiceOrderRepository,
    },
    { provide: ServiceOrderReadModel, useClass: TypeOrmServiceOrderReadModel },
    ServiceOrderCommands,
    ServiceOrderQueries,
  ],
  exports: [ServiceOrderCommands],
})
export class ServiceOrdersModule {}

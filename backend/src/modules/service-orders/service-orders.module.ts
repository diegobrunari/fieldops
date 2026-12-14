import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CustomersModule } from '../customers/customers.module';
import { WorkforceModule } from '../workforce/workforce.module';
import { ServiceOrderReadModel } from './application/read-model';
import {
  CollaboratorHandover,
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
import { ServiceOrdersResolver } from './presentation/service-orders.resolver';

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
  providers: [
    ServiceOrdersResolver,
    {
      provide: ServiceOrderRepository,
      useClass: TypeOrmServiceOrderRepository,
    },
    { provide: ServiceOrderReadModel, useClass: TypeOrmServiceOrderReadModel },
    ServiceOrderCommands,
    ServiceOrderQueries,
    CollaboratorHandover,
  ],
  exports: [ServiceOrderCommands],
})
export class ServiceOrdersModule {}

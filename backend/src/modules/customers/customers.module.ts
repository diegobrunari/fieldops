import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import {
  CreateCustomerUseCase,
  GetCustomerUseCase,
  ListCustomersUseCase,
  SetCustomerActiveUseCase,
  UpdateCustomerUseCase,
} from './application/use-cases';
import { CustomerRepository } from './domain/customer.repository';
import { CustomerOrmEntity } from './infrastructure/customer.orm-entity';
import { TypeOrmCustomerRepository } from './infrastructure/typeorm-customer.repository';
import { CustomersController } from './presentation/customers.controller';

/** Bounded context Customers: clientes e locais de atendimento. */
@Module({
  imports: [TypeOrmModule.forFeature([CustomerOrmEntity])],
  controllers: [CustomersController],
  providers: [
    { provide: CustomerRepository, useClass: TypeOrmCustomerRepository },
    CreateCustomerUseCase,
    UpdateCustomerUseCase,
    GetCustomerUseCase,
    ListCustomersUseCase,
    SetCustomerActiveUseCase,
  ],
  exports: [CustomerRepository, CreateCustomerUseCase],
})
export class CustomersModule {}

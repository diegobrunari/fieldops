import { Injectable } from '@nestjs/common';
import { Clock } from '../../../shared/application/clock';
import { mapPage, Paginated } from '../../../shared/application/pagination';
import {
  ConflictError,
  EntityNotFoundError,
} from '../../../shared/domain/domain-error';
import { Customer, CustomerData } from '../domain/customer.entity';
import {
  CustomerFilter,
  CustomerRepository,
} from '../domain/customer.repository';
import { toCustomerView, CustomerView } from './customer.view';

@Injectable()
export class CreateCustomerUseCase {
  constructor(
    private readonly customers: CustomerRepository,
    private readonly clock: Clock,
  ) {}

  async execute(data: CustomerData): Promise<CustomerView> {
    const customer = Customer.create(data, this.clock.now());
    if (
      customer.document &&
      (await this.customers.findByDocument(customer.document.value))
    ) {
      throw new ConflictError('Já existe um cliente com este CPF/CNPJ');
    }
    await this.customers.save(customer);
    return toCustomerView(customer);
  }
}

@Injectable()
export class UpdateCustomerUseCase {
  constructor(
    private readonly customers: CustomerRepository,
    private readonly clock: Clock,
  ) {}

  async execute(id: string, data: CustomerData): Promise<CustomerView> {
    const customer = await this.customers.findById(id);
    if (!customer) throw new EntityNotFoundError('Cliente', id);
    customer.update(data, this.clock.now());
    if (customer.document) {
      const other = await this.customers.findByDocument(
        customer.document.value,
      );
      if (other && other.id !== id)
        throw new ConflictError('Já existe um cliente com este CPF/CNPJ');
    }
    await this.customers.save(customer);
    return toCustomerView(customer);
  }
}

@Injectable()
export class SetCustomerActiveUseCase {
  constructor(
    private readonly customers: CustomerRepository,
    private readonly clock: Clock,
  ) {}

  async execute(id: string, active: boolean): Promise<CustomerView> {
    const customer = await this.customers.findById(id);
    if (!customer) throw new EntityNotFoundError('Cliente', id);
    customer.setActive(active, this.clock.now());
    await this.customers.save(customer);
    return toCustomerView(customer);
  }
}

@Injectable()
export class GetCustomerUseCase {
  constructor(private readonly customers: CustomerRepository) {}

  async execute(id: string): Promise<CustomerView> {
    const customer = await this.customers.findById(id);
    if (!customer) throw new EntityNotFoundError('Cliente', id);
    return toCustomerView(customer);
  }
}

@Injectable()
export class ListCustomersUseCase {
  constructor(private readonly customers: CustomerRepository) {}

  async execute(filter: CustomerFilter): Promise<Paginated<CustomerView>> {
    return mapPage(await this.customers.list(filter), toCustomerView);
  }
}

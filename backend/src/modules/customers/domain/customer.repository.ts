import { PageQuery, Paginated } from '../../../shared/application/pagination';
import { Customer } from './customer.entity';

export interface CustomerFilter extends PageQuery {
  search?: string;
  active?: boolean;
}

export abstract class CustomerRepository {
  abstract findById(id: string): Promise<Customer | null>;
  abstract findByDocument(document: string): Promise<Customer | null>;
  abstract list(filter: CustomerFilter): Promise<Paginated<Customer>>;
  abstract save(customer: Customer): Promise<void>;
}

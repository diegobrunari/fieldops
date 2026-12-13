import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { escapeLike } from '../../../shared/application/search';
import { Paginated } from '../../../shared/application/pagination';
import { Email } from '../../../shared/domain/value-objects/email.vo';
import { Address } from '../domain/address.vo';
import { Customer } from '../domain/customer.entity';
import {
  CustomerFilter,
  CustomerRepository,
} from '../domain/customer.repository';
import { Document } from '../domain/document.vo';
import { CustomerOrmEntity } from './customer.orm-entity';

const Mapper = {
  toDomain(r: CustomerOrmEntity): Customer {
    return Customer.restore({
      id: r.id,
      name: r.name,
      document: Document.createOptional(r.document),
      email: Email.createOptional(r.email),
      phone: r.phone,
      address: Address.create({
        street: r.street,
        number: r.number,
        complement: r.complement,
        district: r.district,
        city: r.city,
        state: r.state,
        zipCode: r.zipCode,
        latitude: r.latitude,
        longitude: r.longitude,
      }),
      notes: r.notes,
      active: r.active,
      createdAt: r.createdAt,
      updatedAt: r.updatedAt,
    });
  },
  toOrm(c: Customer): CustomerOrmEntity {
    const a = c.address;
    return Object.assign(new CustomerOrmEntity(), {
      id: c.id,
      name: c.name,
      document: c.document?.value ?? null,
      email: c.email?.value ?? null,
      phone: c.phone,
      street: a.street,
      number: a.number,
      complement: a.complement,
      district: a.district,
      city: a.city,
      state: a.state,
      zipCode: a.zipCode,
      latitude: a.location?.latitude ?? null,
      longitude: a.location?.longitude ?? null,
      notes: c.notes,
      active: c.active,
      createdAt: c.createdAt,
      updatedAt: c.updatedAt,
    });
  },
};

@Injectable()
export class TypeOrmCustomerRepository extends CustomerRepository {
  constructor(
    @InjectRepository(CustomerOrmEntity)
    private readonly repo: Repository<CustomerOrmEntity>,
  ) {
    super();
  }

  async findById(id: string) {
    const row = await this.repo.findOneBy({ id });
    return row ? Mapper.toDomain(row) : null;
  }

  async findByDocument(document: string) {
    const row = await this.repo.findOneBy({ document });
    return row ? Mapper.toDomain(row) : null;
  }

  async list(filter: CustomerFilter): Promise<Paginated<Customer>> {
    const qb = this.repo.createQueryBuilder('c');
    if (filter.search) {
      const digits = filter.search.replace(/\D/g, '');
      qb.andWhere(
        digits
          ? '(c.name ILIKE :s OR c.city ILIKE :s OR c.document LIKE :d)'
          : '(c.name ILIKE :s OR c.city ILIKE :s)',
        { s: `%${escapeLike(filter.search)}%`, d: `%${digits}%` },
      );
    }
    if (filter.active !== undefined)
      qb.andWhere('c.active = :active', { active: filter.active });
    const [rows, total] = await qb
      .orderBy('c.name', 'ASC')
      .skip((filter.page - 1) * filter.pageSize)
      .take(filter.pageSize)
      .getManyAndCount();
    return {
      items: rows.map((r) => Mapper.toDomain(r)),
      total,
      page: filter.page,
      pageSize: filter.pageSize,
    };
  }

  async save(customer: Customer) {
    await this.repo.save(Mapper.toOrm(customer));
  }
}

import { randomUUID } from 'node:crypto';
import { Guard } from '../../../shared/domain/guard';
import { Email } from '../../../shared/domain/value-objects/email.vo';
import { Address, AddressData } from './address.vo';
import { Document } from './document.vo';

export interface CustomerProps {
  id: string;
  name: string;
  document: Document | null;
  email: Email | null;
  phone: string | null;
  address: Address;
  notes: string | null;
  active: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface CustomerData {
  name: string;
  document?: string | null;
  email?: string | null;
  phone?: string | null;
  address: AddressData;
  notes?: string | null;
}

/** Agregado Customer (contexto Customers): onde o serviço é executado. */
export class Customer {
  private constructor(private readonly props: CustomerProps) {}

  static create(data: CustomerData, now: Date): Customer {
    return new Customer({
      id: randomUUID(),
      ...Customer.validate(data),
      active: true,
      createdAt: now,
      updatedAt: now,
    });
  }

  static restore(props: CustomerProps): Customer {
    return new Customer(props);
  }

  private static validate(d: CustomerData) {
    return {
      name: Guard.maxLength(Guard.notBlank(d.name, 'Nome'), 160, 'Nome'),
      document: Document.createOptional(d.document),
      email: Email.createOptional(d.email),
      phone: Guard.optional(d.phone),
      address: Address.create(d.address),
      notes: Guard.optional(d.notes),
    };
  }

  get id() {
    return this.props.id;
  }
  get name() {
    return this.props.name;
  }
  get document() {
    return this.props.document;
  }
  get email() {
    return this.props.email;
  }
  get phone() {
    return this.props.phone;
  }
  get address() {
    return this.props.address;
  }
  get notes() {
    return this.props.notes;
  }
  get active() {
    return this.props.active;
  }
  get createdAt() {
    return this.props.createdAt;
  }
  get updatedAt() {
    return this.props.updatedAt;
  }

  update(data: CustomerData, now: Date): void {
    Object.assign(this.props, Customer.validate(data), { updatedAt: now });
  }

  setActive(active: boolean, now: Date): void {
    this.props.active = active;
    this.props.updatedAt = now;
  }
}

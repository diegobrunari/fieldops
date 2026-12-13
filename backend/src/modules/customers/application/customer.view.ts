import { Customer } from '../domain/customer.entity';

export interface CustomerView {
  id: string;
  name: string;
  document: string | null;
  documentType: 'CPF' | 'CNPJ' | null;
  email: string | null;
  phone: string | null;
  address: {
    street: string;
    number: string;
    complement: string | null;
    district: string;
    city: string;
    state: string;
    zipCode: string;
    latitude: number | null;
    longitude: number | null;
  };
  notes: string | null;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export function toCustomerView(c: Customer): CustomerView {
  const a = c.address;
  return {
    id: c.id,
    name: c.name,
    document: c.document?.value ?? null,
    documentType: c.document?.type ?? null,
    email: c.email?.value ?? null,
    phone: c.phone,
    address: {
      street: a.street,
      number: a.number,
      complement: a.complement,
      district: a.district,
      city: a.city,
      state: a.state,
      zipCode: a.zipCode,
      latitude: a.location?.latitude ?? null,
      longitude: a.location?.longitude ?? null,
    },
    notes: c.notes,
    active: c.active,
    createdAt: c.createdAt.toISOString(),
    updatedAt: c.updatedAt.toISOString(),
  };
}

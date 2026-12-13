import { InvalidArgumentError } from '../../../shared/domain/domain-error';
import { Guard } from '../../../shared/domain/guard';
import { GeoPoint } from '../../../shared/domain/value-objects/geo-point.vo';

export interface AddressData {
  street: string;
  number: string;
  complement?: string | null;
  district: string;
  city: string;
  state: string;
  zipCode: string;
  latitude?: number | null;
  longitude?: number | null;
}

/** Value Object: endereço brasileiro + coordenada opcional (para mapa e check-in). */
export class Address {
  private constructor(
    readonly street: string,
    readonly number: string,
    readonly complement: string | null,
    readonly district: string,
    readonly city: string,
    readonly state: string,
    readonly zipCode: string,
    readonly location: GeoPoint | null,
  ) {}

  static create(d: AddressData): Address {
    const zip = (d.zipCode ?? '').replace(/\D/g, '');
    if (zip.length !== 8)
      throw new InvalidArgumentError('CEP deve ter 8 dígitos');
    const state = Guard.notBlank(d.state, 'UF').toUpperCase();
    if (!/^[A-Z]{2}$/.test(state))
      throw new InvalidArgumentError('UF inválida');
    return new Address(
      Guard.notBlank(d.street, 'Logradouro'),
      Guard.notBlank(d.number, 'Número'),
      Guard.optional(d.complement),
      Guard.notBlank(d.district, 'Bairro'),
      Guard.notBlank(d.city, 'Cidade'),
      state,
      zip,
      GeoPoint.createOptional(d.latitude, d.longitude),
    );
  }

  oneLine(): string {
    const compl = this.complement ? ` - ${this.complement}` : '';
    return `${this.street}, ${this.number}${compl} - ${this.district}, ${this.city}/${this.state}`;
  }
}

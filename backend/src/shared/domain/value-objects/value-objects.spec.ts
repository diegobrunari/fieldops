import { Document } from '../../../modules/customers/domain/document.vo';
import { Address } from '../../../modules/customers/domain/address.vo';
import { InvalidArgumentError } from '../domain-error';
import { Email } from './email.vo';
import { GeoPoint } from './geo-point.vo';

describe('Value Objects', () => {
  it('Email normaliza e valida', () => {
    expect(Email.create('  Fulano@Exemplo.COM ').value).toBe(
      'fulano@exemplo.com',
    );
    expect(() => Email.create('sem-arroba')).toThrow(InvalidArgumentError);
    expect(Email.createOptional('')).toBeNull();
  });

  it('GeoPoint valida faixa e calcula distância', () => {
    expect(() => GeoPoint.create(91, 0)).toThrow(InvalidArgumentError);
    expect(() => GeoPoint.create(0, -181)).toThrow(InvalidArgumentError);
    const paulista = GeoPoint.create(-23.5614, -46.6559);
    const se = GeoPoint.create(-23.5505, -46.6333);
    const d = paulista.distanceTo(se);
    expect(d).toBeGreaterThan(2400);
    expect(d).toBeLessThan(2700);
    expect(GeoPoint.createOptional(null, 1)).toBeNull();
  });

  it('Document aceita CPF/CNPJ válidos (com ou sem máscara) e rejeita inválidos', () => {
    expect(Document.create('529.982.247-25')).toMatchObject({
      value: '52998224725',
      type: 'CPF',
    });
    expect(Document.create('11222333000181')).toMatchObject({ type: 'CNPJ' });
    expect(() => Document.create('111.111.111-11')).toThrow(
      InvalidArgumentError,
    );
    expect(() => Document.create('11.222.333/0001-82')).toThrow(
      InvalidArgumentError,
    );
    expect(Document.createOptional('  ')).toBeNull();
  });

  it('Address normaliza CEP/UF e monta linha única', () => {
    const a = Address.create({
      street: 'Av. Paulista',
      number: '1000',
      district: 'Bela Vista',
      city: 'São Paulo',
      state: 'sp',
      zipCode: '01310-100',
    });
    expect(a.zipCode).toBe('01310100');
    expect(a.state).toBe('SP');
    expect(a.oneLine()).toBe('Av. Paulista, 1000 - Bela Vista, São Paulo/SP');
    expect(() =>
      Address.create({
        street: 'a',
        number: '1',
        district: 'b',
        city: 'c',
        state: 'SPP',
        zipCode: '01310100',
      }),
    ).toThrow();
  });
});

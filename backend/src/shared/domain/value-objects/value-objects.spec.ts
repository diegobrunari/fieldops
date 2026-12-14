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
    // Mesma latitude, 0,025° de longitude em Rio Preto ≈ 2,6 km.
    const catedral = GeoPoint.create(-20.8113, -49.3758);
    const leste = GeoPoint.create(-20.8113, -49.3508);
    const d = catedral.distanceTo(leste);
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
      street: 'Av. Alberto Andaló',
      number: '1000',
      district: 'Centro',
      city: 'São José do Rio Preto',
      state: 'sp',
      zipCode: '15015-000',
    });
    expect(a.zipCode).toBe('15015000');
    expect(a.state).toBe('SP');
    expect(a.oneLine()).toBe(
      'Av. Alberto Andaló, 1000 - Centro, São José do Rio Preto/SP',
    );
    expect(() =>
      Address.create({
        street: 'a',
        number: '1',
        district: 'b',
        city: 'c',
        state: 'SPP',
        zipCode: '15015000',
      }),
    ).toThrow();
  });
});

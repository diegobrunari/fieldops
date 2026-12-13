import { InvalidArgumentError } from '../../../shared/domain/domain-error';

/**
 * Value Object: documento brasileiro (CPF ou CNPJ) com validação de dígitos verificadores.
 * Armazenado só com dígitos; formatação é responsabilidade da interface.
 */
export class Document {
  private constructor(
    readonly value: string,
    readonly type: 'CPF' | 'CNPJ',
  ) {}

  static create(raw: string): Document {
    const digits = (raw ?? '').replace(/\D/g, '');
    if (digits.length === 11 && Document.isValidCpf(digits))
      return new Document(digits, 'CPF');
    if (digits.length === 14 && Document.isValidCnpj(digits))
      return new Document(digits, 'CNPJ');
    throw new InvalidArgumentError(`CPF/CNPJ inválido: ${raw}`);
  }

  static createOptional(raw?: string | null): Document | null {
    return raw && raw.replace(/\D/g, '') ? Document.create(raw) : null;
  }

  private static isValidCpf(cpf: string): boolean {
    if (/^(\d)\1{10}$/.test(cpf)) return false;
    const calc = (len: number) => {
      let sum = 0;
      for (let i = 0; i < len; i++) sum += Number(cpf[i]) * (len + 1 - i);
      const rest = (sum * 10) % 11;
      return rest === 10 ? 0 : rest;
    };
    return calc(9) === Number(cpf[9]) && calc(10) === Number(cpf[10]);
  }

  private static isValidCnpj(cnpj: string): boolean {
    if (/^(\d)\1{13}$/.test(cnpj)) return false;
    const calc = (len: number) => {
      const weights =
        len === 12
          ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]
          : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
      const sum = weights.reduce((acc, w, i) => acc + Number(cnpj[i]) * w, 0);
      const rest = sum % 11;
      return rest < 2 ? 0 : 11 - rest;
    };
    return calc(12) === Number(cnpj[12]) && calc(13) === Number(cnpj[13]);
  }
}

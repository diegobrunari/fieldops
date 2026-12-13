import { InvalidArgumentError } from './domain-error';

/** Pequenas asserções reutilizadas pelas entidades e value objects. */
export const Guard = {
  notBlank(value: string | undefined | null, field: string): string {
    const trimmed = (value ?? '').trim();
    if (!trimmed) throw new InvalidArgumentError(`${field} é obrigatório`);
    return trimmed;
  },

  maxLength(value: string, max: number, field: string): string {
    if (value.length > max) {
      throw new InvalidArgumentError(
        `${field} deve ter no máximo ${max} caracteres`,
      );
    }
    return value;
  },

  positiveInt(value: number, field: string): number {
    if (!Number.isInteger(value) || value <= 0) {
      throw new InvalidArgumentError(`${field} deve ser um inteiro positivo`);
    }
    return value;
  },

  /** Normaliza string opcional: '' / espaços viram null. */
  optional(value: string | undefined | null): string | null {
    const trimmed = (value ?? '').trim();
    return trimmed ? trimmed : null;
  },
};

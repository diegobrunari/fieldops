import { InvalidArgumentError } from '../domain-error';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Value Object: e-mail normalizado (minúsculo, sem espaços) e validado. */
export class Email {
  private constructor(readonly value: string) {}

  static create(raw: string): Email {
    const normalized = (raw ?? '').trim().toLowerCase();
    if (!EMAIL_REGEX.test(normalized) || normalized.length > 160) {
      throw new InvalidArgumentError(`E-mail inválido: ${raw}`);
    }
    return new Email(normalized);
  }

  static createOptional(raw?: string | null): Email | null {
    return raw && raw.trim() ? Email.create(raw) : null;
  }

  equals(other: Email): boolean {
    return this.value === other.value;
  }

  toString(): string {
    return this.value;
  }
}

/**
 * Erros de domínio: expressam violações de regra de negócio sem depender de HTTP.
 * A camada de apresentação (DomainExceptionFilter) traduz cada tipo em um erro GraphQL com code/status.
 */
export abstract class DomainError extends Error {
  abstract readonly code: string;

  constructor(message: string) {
    super(message);
    this.name = new.target.name;
  }
}

/** Dado de entrada inválido para uma regra do domínio (→ 400). */
export class InvalidArgumentError extends DomainError {
  readonly code = 'INVALID_ARGUMENT';
}

/** Agregado/entidade não encontrado (→ 404). */
export class EntityNotFoundError extends DomainError {
  readonly code = 'NOT_FOUND';

  constructor(entity: string, id: string) {
    super(`${entity} não encontrado(a): ${id}`);
  }
}

/** Estado atual não permite a operação (ex.: transição de status inválida) (→ 422). */
export class BusinessRuleViolationError extends DomainError {
  readonly code = 'BUSINESS_RULE_VIOLATION';
}

/** Conflito de unicidade (ex.: e-mail já cadastrado) (→ 409). */
export class ConflictError extends DomainError {
  readonly code = 'CONFLICT';
}

/** Usuário autenticado sem permissão sobre o recurso específico (→ 403). */
export class ForbiddenActionError extends DomainError {
  readonly code = 'FORBIDDEN';
}

/** Credenciais inválidas (→ 401). */
export class InvalidCredentialsError extends DomainError {
  readonly code = 'INVALID_CREDENTIALS';

  constructor() {
    super('E-mail ou senha inválidos');
  }
}

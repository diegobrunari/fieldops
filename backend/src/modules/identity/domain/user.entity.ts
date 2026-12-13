import { randomUUID } from 'node:crypto';
import { BusinessRuleViolationError } from '../../../shared/domain/domain-error';
import { Guard } from '../../../shared/domain/guard';
import { Email } from '../../../shared/domain/value-objects/email.vo';

/**
 * Papéis do sistema.
 * - ADMIN: tudo, inclusive gestão de usuários.
 * - MANAGER (gestor/despachante): cadastra clientes, colaboradores e distribui ordens.
 * - TECHNICIAN (colaborador em campo): vê e executa apenas as próprias ordens.
 */
export enum UserRole {
  ADMIN = 'ADMIN',
  MANAGER = 'MANAGER',
  TECHNICIAN = 'TECHNICIAN',
}

export interface UserProps {
  id: string;
  name: string;
  email: Email;
  passwordHash: string;
  role: UserRole;
  active: boolean;
  /** Vínculo com o colaborador de campo (apenas para TECHNICIAN). */
  collaboratorId: string | null;
  createdAt: Date;
}

/** Agregado User (contexto Identity): conta de acesso ao sistema. */
export class User {
  private constructor(private readonly props: UserProps) {}

  static create(
    input: {
      name: string;
      email: string;
      passwordHash: string;
      role: UserRole;
      collaboratorId?: string | null;
    },
    now: Date,
  ): User {
    if (input.role === UserRole.TECHNICIAN && !input.collaboratorId) {
      throw new BusinessRuleViolationError(
        'Usuário técnico precisa estar vinculado a um colaborador',
      );
    }
    return new User({
      id: randomUUID(),
      name: Guard.maxLength(Guard.notBlank(input.name, 'Nome'), 120, 'Nome'),
      email: Email.create(input.email),
      passwordHash: input.passwordHash,
      role: input.role,
      active: true,
      collaboratorId: input.collaboratorId ?? null,
      createdAt: now,
    });
  }

  /** Reconstrói a partir da persistência (sem revalidar regras de criação). */
  static restore(props: UserProps): User {
    return new User(props);
  }

  get id() {
    return this.props.id;
  }
  get name() {
    return this.props.name;
  }
  get email() {
    return this.props.email;
  }
  get passwordHash() {
    return this.props.passwordHash;
  }
  get role() {
    return this.props.role;
  }
  get active() {
    return this.props.active;
  }
  get collaboratorId() {
    return this.props.collaboratorId;
  }
  get createdAt() {
    return this.props.createdAt;
  }

  deactivate(): void {
    this.props.active = false;
  }

  activate(): void {
    this.props.active = true;
  }

  rename(name: string): void {
    this.props.name = Guard.maxLength(
      Guard.notBlank(name, 'Nome'),
      120,
      'Nome',
    );
  }
}

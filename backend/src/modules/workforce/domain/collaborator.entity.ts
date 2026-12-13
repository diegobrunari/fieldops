import { randomUUID } from 'node:crypto';
import { Guard } from '../../../shared/domain/guard';
import { Email } from '../../../shared/domain/value-objects/email.vo';
import { GeoPoint } from '../../../shared/domain/value-objects/geo-point.vo';
import {
  BusinessRuleViolationError,
  InvalidArgumentError,
} from '../../../shared/domain/domain-error';

export interface CollaboratorProps {
  id: string;
  name: string;
  email: Email;
  phone: string | null;
  jobTitle: string;
  skills: string[];
  active: boolean;
  lastLocation: GeoPoint | null;
  lastLocationAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface CollaboratorData {
  name: string;
  email: string;
  phone?: string | null;
  jobTitle: string;
  skills?: string[];
}

const MAX_SKILLS = 20;

function normalizeSkills(skills: string[] = []): string[] {
  const unique = [...new Set(skills.map((s) => s.trim()).filter(Boolean))];
  if (unique.length > MAX_SKILLS) {
    throw new InvalidArgumentError(
      `Máximo de ${MAX_SKILLS} habilidades por colaborador`,
    );
  }
  return unique;
}

/**
 * Agregado Collaborator (contexto Workforce): pessoa que executa serviços em campo.
 * A conta de acesso (login) é um conceito de outro contexto (Identity) e é ligada por id.
 */
export class Collaborator {
  private constructor(private readonly props: CollaboratorProps) {}

  static create(data: CollaboratorData, now: Date): Collaborator {
    return new Collaborator({
      id: randomUUID(),
      ...Collaborator.validate(data),
      active: true,
      lastLocation: null,
      lastLocationAt: null,
      createdAt: now,
      updatedAt: now,
    });
  }

  static restore(props: CollaboratorProps): Collaborator {
    return new Collaborator(props);
  }

  private static validate(data: CollaboratorData) {
    return {
      name: Guard.maxLength(Guard.notBlank(data.name, 'Nome'), 120, 'Nome'),
      email: Email.create(data.email),
      phone: Guard.optional(data.phone),
      jobTitle: Guard.maxLength(
        Guard.notBlank(data.jobTitle, 'Função'),
        80,
        'Função',
      ),
      skills: normalizeSkills(data.skills),
    };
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
  get phone() {
    return this.props.phone;
  }
  get jobTitle() {
    return this.props.jobTitle;
  }
  get skills() {
    return [...this.props.skills];
  }
  get active() {
    return this.props.active;
  }
  get lastLocation() {
    return this.props.lastLocation;
  }
  get lastLocationAt() {
    return this.props.lastLocationAt;
  }
  get createdAt() {
    return this.props.createdAt;
  }
  get updatedAt() {
    return this.props.updatedAt;
  }

  update(data: CollaboratorData, now: Date): void {
    Object.assign(this.props, Collaborator.validate(data), { updatedAt: now });
  }

  deactivate(now: Date): void {
    this.props.active = false;
    this.props.updatedAt = now;
  }

  activate(now: Date): void {
    this.props.active = true;
    this.props.updatedAt = now;
  }

  /** Atualiza a última posição conhecida (enviada pelo app do técnico). */
  reportLocation(point: GeoPoint, at: Date): void {
    if (!this.props.active) {
      throw new BusinessRuleViolationError(
        'Colaborador inativo não pode reportar localização',
      );
    }
    this.props.lastLocation = point;
    this.props.lastLocationAt = at;
  }
}

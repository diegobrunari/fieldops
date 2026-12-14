import { Injectable } from '@nestjs/common';
import { Clock } from '../../../shared/application/clock';
import { LiveEvents } from '../../../shared/application/live-events';
import { mapPage, Paginated } from '../../../shared/application/pagination';
import {
  ConflictError,
  EntityNotFoundError,
  ForbiddenActionError,
} from '../../../shared/domain/domain-error';
import { GeoPoint } from '../../../shared/domain/value-objects/geo-point.vo';
import {
  CreateUserUseCase,
  SetCollaboratorAccessActiveUseCase,
} from '../../identity/application/use-cases';
import { UserRepository } from '../../identity/domain/ports';
import { UserRole } from '../../identity/domain/user.entity';
import { Collaborator, CollaboratorData } from '../domain/collaborator.entity';
import {
  CollaboratorFilter,
  CollaboratorRepository,
} from '../domain/collaborator.repository';

export interface CollaboratorView {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  jobTitle: string;
  skills: string[];
  active: boolean;
  lastLocation: { latitude: number; longitude: number; at: string } | null;
}

export function toCollaboratorView(c: Collaborator): CollaboratorView {
  return {
    id: c.id,
    name: c.name,
    email: c.email.value,
    phone: c.phone,
    jobTitle: c.jobTitle,
    skills: c.skills,
    active: c.active,
    lastLocation:
      c.lastLocation && c.lastLocationAt
        ? { ...c.lastLocation.toJSON(), at: c.lastLocationAt.toISOString() }
        : null,
  };
}

export interface CreateCollaboratorCommand extends CollaboratorData {
  /** Se informado, cria também o login do técnico. */
  accessPassword?: string;
}

@Injectable()
export class CreateCollaboratorUseCase {
  constructor(
    private readonly collaborators: CollaboratorRepository,
    private readonly users: UserRepository,
    private readonly createUser: CreateUserUseCase,
    private readonly clock: Clock,
  ) {}

  async execute(cmd: CreateCollaboratorCommand): Promise<CollaboratorView> {
    const collaborator = Collaborator.create(cmd, this.clock.now());
    const email = collaborator.email.value;
    if (await this.collaborators.findByEmail(email)) {
      throw new ConflictError('Já existe um colaborador com este e-mail');
    }
    if (cmd.accessPassword && (await this.users.findByEmail(email))) {
      throw new ConflictError('Já existe um login com este e-mail');
    }
    await this.collaborators.save(collaborator);
    if (cmd.accessPassword) {
      await this.createUser.execute({
        name: collaborator.name,
        email,
        password: cmd.accessPassword,
        role: UserRole.TECHNICIAN,
        collaboratorId: collaborator.id,
      });
    }
    return toCollaboratorView(collaborator);
  }
}

@Injectable()
export class UpdateCollaboratorUseCase {
  constructor(
    private readonly collaborators: CollaboratorRepository,
    private readonly clock: Clock,
  ) {}

  async execute(id: string, data: CollaboratorData): Promise<CollaboratorView> {
    const collaborator = await this.collaborators.findById(id);
    if (!collaborator) throw new EntityNotFoundError('Colaborador', id);
    const sameEmail = await this.collaborators.findByEmail(data.email);
    if (sameEmail && sameEmail.id !== id) {
      throw new ConflictError('Já existe um colaborador com este e-mail');
    }
    collaborator.update(data, this.clock.now());
    await this.collaborators.save(collaborator);
    return toCollaboratorView(collaborator);
  }
}

/** Desativar o colaborador também bloqueia o login dele. */
@Injectable()
export class SetCollaboratorActiveUseCase {
  constructor(
    private readonly collaborators: CollaboratorRepository,
    private readonly access: SetCollaboratorAccessActiveUseCase,
    private readonly clock: Clock,
  ) {}

  async execute(id: string, active: boolean): Promise<CollaboratorView> {
    const collaborator = await this.collaborators.findById(id);
    if (!collaborator) throw new EntityNotFoundError('Colaborador', id);
    if (active) collaborator.activate(this.clock.now());
    else collaborator.deactivate(this.clock.now());
    await this.collaborators.save(collaborator);
    await this.access.execute(id, active);
    return toCollaboratorView(collaborator);
  }
}

@Injectable()
export class ListCollaboratorsUseCase {
  constructor(private readonly collaborators: CollaboratorRepository) {}

  async execute(
    filter: CollaboratorFilter,
  ): Promise<Paginated<CollaboratorView>> {
    return mapPage(await this.collaborators.list(filter), toCollaboratorView);
  }

  async withLocation(): Promise<CollaboratorView[]> {
    return (await this.collaborators.listWithLocation()).map(
      toCollaboratorView,
    );
  }
}

@Injectable()
export class ReportLocationUseCase {
  constructor(
    private readonly collaborators: CollaboratorRepository,
    private readonly clock: Clock,
    private readonly events: LiveEvents,
  ) {}

  async execute(
    collaboratorId: string | null,
    latitude: number,
    longitude: number,
  ): Promise<void> {
    if (!collaboratorId) {
      throw new ForbiddenActionError(
        'Apenas colaboradores de campo reportam localização',
      );
    }
    const collaborator = await this.collaborators.findById(collaboratorId);
    if (!collaborator)
      throw new EntityNotFoundError('Colaborador', collaboratorId);
    collaborator.reportLocation(
      GeoPoint.create(latitude, longitude),
      this.clock.now(),
    );
    await this.collaborators.save(collaborator);
    this.events.publish(
      'LOCATION_UPDATED',
      `${collaborator.name} enviou a posição`,
    );
  }
}

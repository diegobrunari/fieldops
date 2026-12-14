import { Injectable } from '@nestjs/common';
import { Clock } from '../../../shared/application/clock';
import { LiveEvents } from '../../../shared/application/live-events';
import { Paginated } from '../../../shared/application/pagination';
import {
  BusinessRuleViolationError,
  EntityNotFoundError,
  ForbiddenActionError,
  InvalidArgumentError,
} from '../../../shared/domain/domain-error';
import { GeoPoint } from '../../../shared/domain/value-objects/geo-point.vo';
import { CustomerRepository } from '../../customers/domain/customer.repository';
import { UserRole } from '../../identity/domain/user.entity';
import {
  CollaboratorView,
  SetCollaboratorActiveUseCase,
} from '../../workforce/application/use-cases';
import { CollaboratorRepository } from '../../workforce/domain/collaborator.repository';
import { ServiceOrder } from '../domain/service-order.entity';
import { ServiceOrderRepository } from '../domain/service-order.repository';
import {
  ServiceOrderPriority,
  ServiceOrderStatus,
  STATUS_LABEL,
} from '../domain/service-order-status';
import {
  DashboardView,
  ServiceOrderDetailView,
  ServiceOrderFilter,
  ServiceOrderReadModel,
  ServiceOrderView,
} from './read-model';

/** Quem está executando a ação (vem do JWT). */
export interface Actor {
  userId: string;
  role: UserRole;
  collaboratorId: string | null;
}

export interface Coordinates {
  latitude?: number;
  longitude?: number;
}

const toGeo = (c: Coordinates) =>
  GeoPoint.createOptional(c.latitude, c.longitude);

/** Técnico só mexe nas OS atribuídas a ele; gestor/admin em qualquer uma. */
function ensureCanOperate(order: ServiceOrder, actor: Actor): void {
  if (
    actor.role === UserRole.TECHNICIAN &&
    (!actor.collaboratorId || order.collaboratorId !== actor.collaboratorId)
  ) {
    throw new ForbiddenActionError('Esta OS não está atribuída a você');
  }
}

export interface CreateServiceOrderCommand {
  title: string;
  description?: string;
  customerId: string;
  priority: ServiceOrderPriority;
  estimatedMinutes: number;
  collaboratorId?: string;
  scheduledFor?: string;
}

export type OrderAction =
  | { type: 'assign'; collaboratorId: string; scheduledFor: string }
  | { type: 'start-route' }
  | { type: 'check-in'; coords: Coordinates }
  | {
      type: 'complete';
      notes: string;
      receivedBy: string;
      coords: Coordinates;
    }
  | { type: 'cancel'; reason: string };

/**
 * Escrita de OS: carrega o agregado, aplica a regra de negócio (que vive na
 * entidade), salva e devolve a visão detalhada.
 */
@Injectable()
export class ServiceOrderCommands {
  constructor(
    private readonly orders: ServiceOrderRepository,
    private readonly readModel: ServiceOrderReadModel,
    private readonly customers: CustomerRepository,
    private readonly collaborators: CollaboratorRepository,
    private readonly clock: Clock,
    private readonly events: LiveEvents,
  ) {}

  async create(
    cmd: CreateServiceOrderCommand,
    actor: Actor,
  ): Promise<ServiceOrderDetailView> {
    const customer = await this.customers.findById(cmd.customerId);
    if (!customer) throw new EntityNotFoundError('Cliente', cmd.customerId);
    if (!customer.active) {
      throw new BusinessRuleViolationError(
        'Cliente inativo não pode receber OS',
      );
    }

    const now = this.clock.now();
    const order = ServiceOrder.open(cmd, actor.userId, now);
    if (cmd.collaboratorId || cmd.scheduledFor) {
      if (!cmd.collaboratorId || !cmd.scheduledFor) {
        throw new BusinessRuleViolationError(
          'Para agendar informe colaborador e data juntos',
        );
      }
      await this.ensureActiveCollaborator(cmd.collaboratorId);
      order.assign(
        cmd.collaboratorId,
        new Date(cmd.scheduledFor),
        actor.userId,
        now,
      );
    }
    const view = await this.saveAndView(order);
    this.events.publish(
      'ORDER_CREATED',
      `${view.code} criada para ${view.customer.name}`,
    );
    return view;
  }

  async run(id: string, action: OrderAction, actor: Actor) {
    const order = await this.orders.findById(id);
    if (!order) throw new EntityNotFoundError('Ordem de serviço', id);
    const now = this.clock.now();

    switch (action.type) {
      case 'assign':
        this.ensureManager(actor);
        await this.ensureActiveCollaborator(action.collaboratorId);
        order.assign(
          action.collaboratorId,
          new Date(action.scheduledFor),
          actor.userId,
          now,
        );
        break;
      case 'start-route':
        ensureCanOperate(order, actor);
        order.startRoute(actor.userId, now);
        break;
      case 'check-in': {
        ensureCanOperate(order, actor);
        const customer = await this.customers.findById(order.customerId);
        order.checkInAt(
          toGeo(action.coords),
          customer?.address.location ?? null,
          actor.userId,
          now,
        );
        break;
      }
      case 'complete':
        ensureCanOperate(order, actor);
        order.complete(
          action.notes,
          action.receivedBy,
          toGeo(action.coords),
          actor.userId,
          now,
        );
        break;
      case 'cancel':
        this.ensureManager(actor);
        order.cancel(action.reason, actor.userId, now);
        break;
    }
    const view = await this.saveAndView(order);
    this.events.publish(
      'ORDER_UPDATED',
      `${view.code}: ${STATUS_LABEL[view.status].toLowerCase()}`,
    );
    return view;
  }

  private ensureManager(actor: Actor) {
    if (actor.role === UserRole.TECHNICIAN) {
      throw new ForbiddenActionError('Apenas gestores podem fazer isso');
    }
  }

  private async ensureActiveCollaborator(id: string): Promise<void> {
    const collaborator = await this.collaborators.findById(id);
    if (!collaborator) throw new EntityNotFoundError('Colaborador', id);
    if (!collaborator.active) {
      throw new BusinessRuleViolationError(
        'Colaborador inativo não pode receber OS',
      );
    }
  }

  private async saveAndView(
    order: ServiceOrder,
  ): Promise<ServiceOrderDetailView> {
    await this.orders.save(order);
    return (await this.readModel.detail(order.id))!;
  }
}

/**
 * Inativar um técnico sem deixar OS órfã: as OS agendadas dele passam para um
 * substituto; se ele estiver no meio de um atendimento, a inativação espera.
 */
@Injectable()
export class CollaboratorHandover {
  constructor(
    private readonly orders: ServiceOrderRepository,
    private readonly readModel: ServiceOrderReadModel,
    private readonly collaborators: CollaboratorRepository,
    private readonly setActive: SetCollaboratorActiveUseCase,
    private readonly clock: Clock,
    private readonly events: LiveEvents,
  ) {}

  async deactivate(
    id: string,
    replacementId: string | undefined,
    actor: Actor,
  ): Promise<CollaboratorView> {
    if (actor.role === UserRole.TECHNICIAN) {
      throw new ForbiddenActionError('Apenas gestores podem fazer isso');
    }
    const collaborator = await this.collaborators.findById(id);
    if (!collaborator) throw new EntityNotFoundError('Colaborador', id);

    const S = ServiceOrderStatus;
    const pending = (
      await this.readModel.list({
        page: 1,
        pageSize: 100,
        collaboratorId: id,
        status: [S.SCHEDULED, S.EN_ROUTE, S.IN_PROGRESS],
      })
    ).items;
    const busy = pending.filter((o) => o.status !== S.SCHEDULED);
    if (busy.length) {
      throw new BusinessRuleViolationError(
        `${collaborator.name} está em atendimento (${busy.map((o) => o.code).join(', ')}). Conclua ou cancele antes de inativar.`,
      );
    }

    let replacementName = '';
    if (pending.length) {
      if (!replacementId) {
        throw new BusinessRuleViolationError(
          `Escolha quem assume as ${pending.length} OS agendadas de ${collaborator.name}`,
        );
      }
      if (replacementId === id) {
        throw new InvalidArgumentError(
          'O substituto precisa ser outro técnico',
        );
      }
      const replacement = await this.collaborators.findById(replacementId);
      if (!replacement)
        throw new EntityNotFoundError('Colaborador', replacementId);
      if (!replacement.active) {
        throw new BusinessRuleViolationError('O substituto está inativo');
      }
      replacementName = replacement.name;
      const now = this.clock.now();
      for (const item of pending) {
        const order = await this.orders.findById(item.id);
        if (!order) continue;
        order.transferTo(replacementId, actor.userId, now);
        await this.orders.save(order);
      }
    }

    const view = await this.setActive.execute(id, false);
    this.events.publish(
      'ORDER_UPDATED',
      pending.length
        ? `${collaborator.name} foi inativado; ${pending.length} OS passaram para ${replacementName}`
        : `${collaborator.name} foi inativado`,
    );
    return view;
  }
}

/** Leitura de OS: listagem, detalhe e painel. */
@Injectable()
export class ServiceOrderQueries {
  constructor(
    private readonly readModel: ServiceOrderReadModel,
    private readonly clock: Clock,
  ) {}

  list(
    filter: ServiceOrderFilter,
    actor: Actor,
  ): Promise<Paginated<ServiceOrderView>> {
    // Técnico enxerga apenas a própria agenda, independente do filtro enviado.
    if (actor.role === UserRole.TECHNICIAN) {
      filter = {
        ...filter,
        collaboratorId:
          actor.collaboratorId ?? '00000000-0000-0000-0000-000000000000',
      };
    }
    return this.readModel.list(filter);
  }

  async get(id: string, actor: Actor): Promise<ServiceOrderDetailView> {
    const view = await this.readModel.detail(id);
    if (
      !view ||
      (actor.role === UserRole.TECHNICIAN &&
        view.collaborator?.id !== actor.collaboratorId)
    ) {
      throw new EntityNotFoundError('Ordem de serviço', id);
    }
    return view;
  }

  /** `tzOffsetMinutes` = Date.getTimezoneOffset() do navegador, para "hoje" bater com o fuso do gestor. */
  dashboard(tzOffsetMinutes = 180): Promise<DashboardView> {
    const now = this.clock.now();
    const local = new Date(now.getTime() - tzOffsetMinutes * 60_000);
    const dayStartUtc = Date.UTC(
      local.getUTCFullYear(),
      local.getUTCMonth(),
      local.getUTCDate(),
    );
    const dayStart = new Date(dayStartUtc + tzOffsetMinutes * 60_000);
    const dayEnd = new Date(dayStart.getTime() + 24 * 60 * 60_000);
    return this.readModel.dashboard(dayStart, dayEnd, now);
  }
}

import { randomUUID } from 'node:crypto';
import {
  BusinessRuleViolationError,
  InvalidArgumentError,
} from '../../../shared/domain/domain-error';
import { Guard } from '../../../shared/domain/guard';
import { GeoPoint } from '../../../shared/domain/value-objects/geo-point.vo';
import {
  ALLOWED_TRANSITIONS,
  STATUS_LABEL,
  ServiceOrderPriority,
  ServiceOrderStatus,
} from './service-order-status';

/** Registro de cada mudança de status (histórico da OS). */
export interface StatusChange {
  id: string;
  from: ServiceOrderStatus | null;
  to: ServiceOrderStatus;
  at: Date;
  byUserId: string;
  note: string | null;
}

export interface Visit {
  at: Date;
  location: GeoPoint | null;
}

export interface ServiceOrderProps {
  id: string;
  /** Número sequencial (OS-000123), gerado pelo banco; null antes de salvar. */
  number: number | null;
  title: string;
  description: string | null;
  customerId: string;
  collaboratorId: string | null;
  priority: ServiceOrderPriority;
  estimatedMinutes: number;
  scheduledFor: Date | null;
  status: ServiceOrderStatus;
  checkIn: Visit | null;
  /** Distância (m) do check-in até o endereço do cliente. */
  checkInDistanceMeters: number | null;
  checkOut: Visit | null;
  completionNotes: string | null;
  /** Quem acompanhou/recebeu o serviço no cliente (informado no encerramento). */
  completionReceivedBy: string | null;
  cancellationReason: string | null;
  history: StatusChange[];
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface OpenServiceOrderInput {
  title: string;
  description?: string | null;
  customerId: string;
  priority: ServiceOrderPriority;
  estimatedMinutes: number;
}

/**
 * Agregado ServiceOrder: todas as regras do ciclo de vida da OS ficam aqui.
 * Os casos de uso só carregam, chamam o método certo e salvam.
 */
export class ServiceOrder {
  private constructor(private readonly props: ServiceOrderProps) {}

  static open(
    input: OpenServiceOrderInput,
    actorId: string,
    now: Date,
  ): ServiceOrder {
    if (!Object.values(ServiceOrderPriority).includes(input.priority)) {
      throw new InvalidArgumentError('Prioridade inválida');
    }
    const order = new ServiceOrder({
      id: randomUUID(),
      number: null,
      title: Guard.maxLength(
        Guard.notBlank(input.title, 'Título'),
        160,
        'Título',
      ),
      description: Guard.optional(input.description),
      customerId: Guard.notBlank(input.customerId, 'Cliente'),
      collaboratorId: null,
      priority: input.priority,
      estimatedMinutes: Guard.positiveInt(
        input.estimatedMinutes,
        'Duração estimada',
      ),
      scheduledFor: null,
      status: ServiceOrderStatus.OPEN,
      checkIn: null,
      checkInDistanceMeters: null,
      checkOut: null,
      completionNotes: null,
      completionReceivedBy: null,
      cancellationReason: null,
      history: [],
      createdBy: actorId,
      createdAt: now,
      updatedAt: now,
    });
    order.record(null, ServiceOrderStatus.OPEN, actorId, now, null);
    return order;
  }

  static restore(props: ServiceOrderProps): ServiceOrder {
    return new ServiceOrder(props);
  }

  get id() {
    return this.props.id;
  }
  get number() {
    return this.props.number;
  }
  get code() {
    return this.props.number
      ? `OS-${String(this.props.number).padStart(6, '0')}`
      : null;
  }
  get title() {
    return this.props.title;
  }
  get description() {
    return this.props.description;
  }
  get customerId() {
    return this.props.customerId;
  }
  get collaboratorId() {
    return this.props.collaboratorId;
  }
  get priority() {
    return this.props.priority;
  }
  get estimatedMinutes() {
    return this.props.estimatedMinutes;
  }
  get scheduledFor() {
    return this.props.scheduledFor;
  }
  get status() {
    return this.props.status;
  }
  get checkIn() {
    return this.props.checkIn;
  }
  get checkInDistanceMeters() {
    return this.props.checkInDistanceMeters;
  }
  get checkOut() {
    return this.props.checkOut;
  }
  get completionNotes() {
    return this.props.completionNotes;
  }
  get completionReceivedBy() {
    return this.props.completionReceivedBy;
  }
  get cancellationReason() {
    return this.props.cancellationReason;
  }
  get history(): readonly StatusChange[] {
    return this.props.history;
  }
  get createdBy() {
    return this.props.createdBy;
  }
  get createdAt() {
    return this.props.createdAt;
  }
  get updatedAt() {
    return this.props.updatedAt;
  }

  /** Tempo em campo (check-in → conclusão), em minutos. */
  get workedMinutes(): number | null {
    if (!this.props.checkIn || !this.props.checkOut) return null;
    return Math.round(
      (this.props.checkOut.at.getTime() - this.props.checkIn.at.getTime()) /
        60_000,
    );
  }

  /** Chamado pelo repositório depois do INSERT, com o número gerado pelo banco. */
  assignNumber(number: number): void {
    if (this.props.number === null) this.props.number = number;
  }

  /** Atribui (ou reagenda) a OS para um colaborador. */
  assign(
    collaboratorId: string,
    scheduledFor: Date,
    actorId: string,
    now: Date,
  ): void {
    Guard.notBlank(collaboratorId, 'Colaborador');
    if (Number.isNaN(scheduledFor.getTime())) {
      throw new InvalidArgumentError('Data de agendamento inválida');
    }
    const note = this.props.collaboratorId ? 'Reagendada' : null;
    this.transition(ServiceOrderStatus.SCHEDULED, actorId, now, note);
    this.props.collaboratorId = collaboratorId;
    this.props.scheduledFor = scheduledFor;
  }

  /**
   * Troca o técnico de uma OS agendada (ex.: o técnico foi inativado), mantendo
   * o horário. OS já em deslocamento/execução não pode trocar de mãos.
   */
  transferTo(collaboratorId: string, actorId: string, now: Date): void {
    Guard.notBlank(collaboratorId, 'Colaborador');
    if (this.props.status !== ServiceOrderStatus.SCHEDULED) {
      throw new BusinessRuleViolationError(
        `Só dá para trocar o técnico de OS agendada (esta está ${STATUS_LABEL[this.props.status].toLowerCase()})`,
      );
    }
    this.transition(
      ServiceOrderStatus.SCHEDULED,
      actorId,
      now,
      'Técnico substituído',
    );
    this.props.collaboratorId = collaboratorId;
  }

  startRoute(actorId: string, now: Date): void {
    this.transition(ServiceOrderStatus.EN_ROUTE, actorId, now, null);
  }

  /** Check-in: registra a distância até o cliente, mas não bloqueia (GPS erra em ambiente fechado). */
  checkInAt(
    location: GeoPoint | null,
    customerLocation: GeoPoint | null,
    actorId: string,
    now: Date,
  ): void {
    this.transition(ServiceOrderStatus.IN_PROGRESS, actorId, now, null);
    this.props.checkIn = { at: now, location };
    this.props.checkInDistanceMeters =
      location && customerLocation
        ? Math.round(location.distanceTo(customerLocation))
        : null;
  }

  complete(
    notes: string,
    receivedBy: string,
    location: GeoPoint | null,
    actorId: string,
    now: Date,
  ): void {
    const cleanNotes = Guard.notBlank(notes, 'Relato do atendimento');
    const cleanReceivedBy = Guard.maxLength(
      Guard.notBlank(receivedBy, 'Quem acompanhou o atendimento'),
      120,
      'Quem acompanhou o atendimento',
    );
    this.transition(ServiceOrderStatus.COMPLETED, actorId, now, null);
    this.props.checkOut = { at: now, location };
    this.props.completionNotes = cleanNotes;
    this.props.completionReceivedBy = cleanReceivedBy;
  }

  cancel(reason: string, actorId: string, now: Date): void {
    const cleanReason = Guard.notBlank(reason, 'Motivo do cancelamento');
    this.transition(ServiceOrderStatus.CANCELLED, actorId, now, cleanReason);
    this.props.cancellationReason = cleanReason;
  }

  private transition(
    to: ServiceOrderStatus,
    actorId: string,
    now: Date,
    note: string | null,
  ): void {
    const from = this.props.status;
    if (!ALLOWED_TRANSITIONS[from].includes(to)) {
      throw new BusinessRuleViolationError(
        `Transição inválida: ${STATUS_LABEL[from]} → ${STATUS_LABEL[to]}`,
      );
    }
    this.props.status = to;
    this.props.updatedAt = now;
    this.record(from, to, actorId, now, note);
  }

  private record(
    from: ServiceOrderStatus | null,
    to: ServiceOrderStatus,
    byUserId: string,
    at: Date,
    note: string | null,
  ): void {
    this.props.history.push({ id: randomUUID(), from, to, at, byUserId, note });
  }
}

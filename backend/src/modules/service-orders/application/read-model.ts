import { PageQuery, Paginated } from '../../../shared/application/pagination';
import {
  ServiceOrderPriority,
  ServiceOrderStatus,
} from '../domain/service-order-status';

/**
 * Lado de LEITURA (CQRS-lite). Listagens e painel precisam juntar dados de
 * vários contextos (cliente, colaborador, usuário). Em vez de reidratar agregados
 * e fazer N consultas, um read model faz JOINs diretos e devolve views prontas.
 * Escrita continua passando pelo agregado + repositório.
 */
export interface ServiceOrderView {
  id: string;
  number: number;
  code: string;
  title: string;
  description: string | null;
  priority: ServiceOrderPriority;
  status: ServiceOrderStatus;
  estimatedMinutes: number;
  scheduledFor: string | null;
  customer: {
    id: string;
    name: string;
    phone: string | null;
    address: string;
    latitude: number | null;
    longitude: number | null;
  };
  collaborator: { id: string; name: string } | null;
  checkIn: {
    at: string;
    latitude: number | null;
    longitude: number | null;
    distanceMeters: number | null;
  } | null;
  checkOut: {
    at: string;
    latitude: number | null;
    longitude: number | null;
  } | null;
  workedMinutes: number | null;
  completionNotes: string | null;
  completionReceivedBy: string | null;
  cancellationReason: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ServiceOrderDetailView extends ServiceOrderView {
  history: {
    id: string;
    from: ServiceOrderStatus | null;
    to: ServiceOrderStatus;
    at: string;
    byUser: string;
    note: string | null;
  }[];
}

export interface ServiceOrderFilter extends PageQuery {
  search?: string;
  status?: ServiceOrderStatus[];
  collaboratorId?: string;
  customerId?: string;
  from?: Date;
  to?: Date;
}

export interface DashboardView {
  countsByStatus: Record<ServiceOrderStatus, number>;
  today: {
    scheduled: number;
    completed: number;
    late: number;
  };
  avgWorkedMinutesLast30Days: number | null;
  workload: {
    collaboratorId: string;
    name: string;
    open: number;
    completedToday: number;
  }[];
  upcoming: ServiceOrderView[];
}

export abstract class ServiceOrderReadModel {
  abstract list(
    filter: ServiceOrderFilter,
  ): Promise<Paginated<ServiceOrderView>>;
  abstract detail(id: string): Promise<ServiceOrderDetailView | null>;
  abstract dashboard(
    dayStart: Date,
    dayEnd: Date,
    now: Date,
  ): Promise<DashboardView>;
}

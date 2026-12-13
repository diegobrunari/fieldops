/**
 * Ciclo de vida de uma Ordem de Serviço (OS):
 *
 *   OPEN → SCHEDULED → EN_ROUTE → IN_PROGRESS → COMPLETED
 *   (check-in pode ser feito direto de SCHEDULED; qualquer etapa não final pode ser CANCELLED)
 */
export enum ServiceOrderStatus {
  OPEN = 'OPEN',
  SCHEDULED = 'SCHEDULED',
  EN_ROUTE = 'EN_ROUTE',
  IN_PROGRESS = 'IN_PROGRESS',
  COMPLETED = 'COMPLETED',
  CANCELLED = 'CANCELLED',
}

export enum ServiceOrderPriority {
  LOW = 'LOW',
  MEDIUM = 'MEDIUM',
  HIGH = 'HIGH',
  URGENT = 'URGENT',
}

const S = ServiceOrderStatus;

/** Transições permitidas: a regra do fluxo mora só aqui. */
export const ALLOWED_TRANSITIONS: Record<
  ServiceOrderStatus,
  ServiceOrderStatus[]
> = {
  [S.OPEN]: [S.SCHEDULED, S.CANCELLED],
  [S.SCHEDULED]: [S.SCHEDULED, S.EN_ROUTE, S.IN_PROGRESS, S.CANCELLED],
  [S.EN_ROUTE]: [S.IN_PROGRESS, S.CANCELLED],
  [S.IN_PROGRESS]: [S.COMPLETED, S.CANCELLED],
  [S.COMPLETED]: [],
  [S.CANCELLED]: [],
};

export const STATUS_LABEL: Record<ServiceOrderStatus, string> = {
  [S.OPEN]: 'Aberta',
  [S.SCHEDULED]: 'Agendada',
  [S.EN_ROUTE]: 'Em deslocamento',
  [S.IN_PROGRESS]: 'Em execução',
  [S.COMPLETED]: 'Concluída',
  [S.CANCELLED]: 'Cancelada',
};

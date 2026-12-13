import { Component, computed, input } from '@angular/core';
import { OrderPriority, OrderStatus } from '../core/models';
import { Coords } from '../core/api.services';

export const STATUS_LABEL: Record<OrderStatus, string> = {
  OPEN: 'Aberta',
  SCHEDULED: 'Agendada',
  EN_ROUTE: 'Em deslocamento',
  IN_PROGRESS: 'Em execução',
  COMPLETED: 'Concluída',
  CANCELLED: 'Cancelada',
};

/** Ordem do ciclo de vida (usada na "estrada" do painel e nos filtros). */
export const STATUS_FLOW: OrderStatus[] = [
  'OPEN',
  'SCHEDULED',
  'EN_ROUTE',
  'IN_PROGRESS',
  'COMPLETED',
];
export const ALL_STATUSES: OrderStatus[] = [...STATUS_FLOW, 'CANCELLED'];

export const PRIORITY_LABEL: Record<OrderPriority, string> = {
  LOW: 'Baixa',
  MEDIUM: 'Média',
  HIGH: 'Alta',
  URGENT: 'Urgente',
};
export const PRIORITIES: OrderPriority[] = ['LOW', 'MEDIUM', 'HIGH', 'URGENT'];

@Component({
  selector: 'app-status-badge',
  template: `<span class="badge" [attr.data-status]="status()">{{ label() }}</span>`,
})
export class StatusBadge {
  readonly status = input.required<OrderStatus>();
  protected readonly label = computed(() => STATUS_LABEL[this.status()]);
}

@Component({
  selector: 'app-priority-flag',
  template: `<span class="priority" [attr.data-priority]="priority()">{{ label() }}</span>`,
})
export class PriorityFlag {
  readonly priority = input.required<OrderPriority>();
  protected readonly label = computed(() => PRIORITY_LABEL[this.priority()]);
}

/**
 * Posição atual do aparelho. Nunca rejeita: se o GPS falhar ou for negado,
 * devolve {} e a ação segue sem coordenadas (o backend aceita check-in sem GPS).
 */
export function currentPosition(timeoutMs = 8000): Promise<Coords> {
  return new Promise((resolve) => {
    if (!('geolocation' in navigator)) return resolve({});
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ latitude: p.coords.latitude, longitude: p.coords.longitude }),
      () => resolve({}),
      { enableHighAccuracy: true, timeout: timeoutMs, maximumAge: 60_000 },
    );
  });
}

/** Converte ISO → valor aceito por <input type="datetime-local"> (no fuso local). */
export function toLocalInput(iso: string | null | undefined): string {
  const d = iso ? new Date(iso) : new Date(Date.now() + 3600_000);
  const off = d.getTimezoneOffset() * 60_000;
  return new Date(d.getTime() - off).toISOString().slice(0, 16);
}

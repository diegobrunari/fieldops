import { Collaborator, ServiceOrder } from '../core/models';
import { STATUS_LABEL } from '../shared/ui';

export const ORDER_SCHEDULED_COLOR = '#0E7C7B';
export const ORDER_ACTIVE_COLOR = '#D9480F';
export const COLLABORATOR_COLOR = '#F2A900';

export interface MarkerSpec {
  kind: 'collaborator' | 'order';
  latitude: number;
  longitude: number;
  color: string;
  radius: number;
  /** HTML do popup (já escapado). */
  popup: string;
}

/**
 * Monta os marcadores do mapa do painel, em ordem de desenho.
 *
 * Colaboradores vêm primeiro e as OS por último, para que a OS fique POR CIMA:
 * depois do check-in o técnico está no endereço do cliente, e se a ordem fosse
 * inversa o marcador do técnico escondia justamente a OS em andamento.
 * OS iniciadas (em deslocamento / em execução) ganham cor e tamanho próprios.
 */
export function buildMarkers(upcoming: ServiceOrder[], locations: Collaborator[]): MarkerSpec[] {
  const markers: MarkerSpec[] = [];

  for (const c of locations) {
    if (!c.lastLocation) continue;
    markers.push({
      kind: 'collaborator',
      latitude: c.lastLocation.latitude,
      longitude: c.lastLocation.longitude,
      color: COLLABORATOR_COLOR,
      radius: 9,
      popup: `<strong>${escapeHtml(c.name)}</strong><br>${escapeHtml(c.jobTitle)}<br>Visto em ${new Date(c.lastLocation.at).toLocaleString('pt-BR')}`,
    });
  }

  for (const o of upcoming) {
    if (o.customer.latitude == null || o.customer.longitude == null) continue;
    const active = o.status === 'EN_ROUTE' || o.status === 'IN_PROGRESS';
    markers.push({
      kind: 'order',
      latitude: o.customer.latitude,
      longitude: o.customer.longitude,
      color: active ? ORDER_ACTIVE_COLOR : ORDER_SCHEDULED_COLOR,
      radius: active ? 8 : 7,
      popup: `<strong>${escapeHtml(o.code)}</strong> · ${STATUS_LABEL[o.status]}<br>${escapeHtml(o.title)}<br>${escapeHtml(o.customer.name)}`,
    });
  }

  return markers;
}

/** Popups do Leaflet aceitam HTML: escapamos dados vindos da API (evita XSS). */
function escapeHtml(s: string): string {
  return s.replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!,
  );
}

import { Collaborator, ServiceOrder } from '../core/models';
import { buildMarkers, ORDER_ACTIVE_COLOR } from './map-markers';

const order = (
  status: ServiceOrder['status'],
  lat: number | null = -20.81,
  lng: number | null = -49.38,
) =>
  ({
    id: status,
    code: `OS-${status}`,
    title: 'Visita',
    status,
    customer: { id: 'c', name: 'Cliente', phone: null, address: '', latitude: lat, longitude: lng },
  }) as ServiceOrder;

const tech = (lat: number, lng: number) =>
  ({
    id: 't',
    name: 'Técnico',
    jobTitle: 'Eletricista',
    lastLocation: { latitude: lat, longitude: lng, at: new Date().toISOString() },
  }) as Collaborator;

describe('buildMarkers (mapa do painel)', () => {
  it('desenha as OS depois dos colaboradores, para ficarem por cima', () => {
    // Técnico fez check-in: está exatamente no endereço do cliente.
    const markers = buildMarkers([order('IN_PROGRESS')], [tech(-20.81, -49.38)]);
    expect(markers.map((m) => m.kind)).toEqual(['collaborator', 'order']);
  });

  it('destaca a OS iniciada (em deslocamento ou em execução) com cor própria', () => {
    const [scheduled, enRoute, inProgress] = buildMarkers(
      [order('SCHEDULED'), order('EN_ROUTE'), order('IN_PROGRESS')],
      [],
    );
    expect(scheduled.color).not.toBe(ORDER_ACTIVE_COLOR);
    expect(enRoute.color).toBe(ORDER_ACTIVE_COLOR);
    expect(inProgress.color).toBe(ORDER_ACTIVE_COLOR);
  });

  it('ignora clientes sem coordenadas', () => {
    expect(buildMarkers([order('IN_PROGRESS', null, null)], [])).toEqual([]);
  });
});

import {
  BusinessRuleViolationError,
  InvalidArgumentError,
} from '../../../shared/domain/domain-error';
import { GeoPoint } from '../../../shared/domain/value-objects/geo-point.vo';
import { ServiceOrder } from './service-order.entity';
import {
  ServiceOrderPriority,
  ServiceOrderStatus,
} from './service-order-status';

const NOW = new Date('2026-12-13T12:00:00Z');
const later = (min: number) => new Date(NOW.getTime() + min * 60_000);
const ACTOR = 'user-1';

const openOrder = () =>
  ServiceOrder.open(
    {
      title: 'Manutenção',
      customerId: 'cust-1',
      priority: ServiceOrderPriority.HIGH,
      estimatedMinutes: 60,
    },
    ACTOR,
    NOW,
  );

describe('ServiceOrder', () => {
  it('nasce aberta e com o primeiro item no histórico', () => {
    const o = openOrder();
    expect(o.status).toBe(ServiceOrderStatus.OPEN);
    expect(o.history).toHaveLength(1);
  });

  it('valida título e duração', () => {
    const base = { customerId: 'c', priority: ServiceOrderPriority.LOW };
    expect(() =>
      ServiceOrder.open(
        { ...base, title: ' ', estimatedMinutes: 30 },
        ACTOR,
        NOW,
      ),
    ).toThrow(InvalidArgumentError);
    expect(() =>
      ServiceOrder.open(
        { ...base, title: 'X', estimatedMinutes: 0 },
        ACTOR,
        NOW,
      ),
    ).toThrow(InvalidArgumentError);
  });

  it('percorre o fluxo completo e calcula o tempo em campo', () => {
    const o = openOrder();
    o.assign('col-1', later(60), ACTOR, NOW);
    o.startRoute(ACTOR, later(50));
    o.checkInAt(null, null, ACTOR, later(70));
    o.complete('Tudo certo', 'Maria (gerente)', null, ACTOR, later(130));
    expect(o.completionReceivedBy).toBe('Maria (gerente)');
    expect(o.status).toBe(ServiceOrderStatus.COMPLETED);
    expect(o.workedMinutes).toBe(60);
    expect(o.history.map((h) => h.to)).toEqual([
      'OPEN',
      'SCHEDULED',
      'EN_ROUTE',
      'IN_PROGRESS',
      'COMPLETED',
    ]);
  });

  it('registra a distância do check-in até o cliente', () => {
    const o = openOrder();
    o.assign('col-1', later(60), ACTOR, NOW);
    o.checkInAt(
      GeoPoint.create(-20.8113, -49.3658), // ~1 km a leste do cliente
      GeoPoint.create(-20.8113, -49.3758),
      ACTOR,
      later(60),
    );
    expect(o.checkInDistanceMeters).toBeGreaterThan(900);
    expect(o.checkInDistanceMeters).toBeLessThan(1100);
  });

  it('bloqueia transições fora do fluxo', () => {
    expect(() => openOrder().startRoute(ACTOR, NOW)).toThrow(
      BusinessRuleViolationError,
    );
    expect(() => openOrder().complete('ok', 'Maria', null, ACTOR, NOW)).toThrow(
      BusinessRuleViolationError,
    );
  });

  it('exige relato para concluir e motivo para cancelar', () => {
    const o = openOrder();
    o.assign('col-1', later(10), ACTOR, NOW);
    o.checkInAt(null, null, ACTOR, later(10));
    expect(() => o.complete('  ', 'Maria', null, ACTOR, later(20))).toThrow(
      InvalidArgumentError,
    );
    expect(() => o.complete('Feito', ' ', null, ACTOR, later(20))).toThrow(
      InvalidArgumentError,
    );
    expect(() => openOrder().cancel('', ACTOR, NOW)).toThrow(
      InvalidArgumentError,
    );
  });

  it('transfere OS agendada para outro técnico, mantendo o horário', () => {
    const o = openOrder();
    o.assign('col-1', later(60), ACTOR, NOW);
    o.transferTo('col-2', ACTOR, later(5));
    expect(o.collaboratorId).toBe('col-2');
    expect(o.status).toBe(ServiceOrderStatus.SCHEDULED);
    expect(o.scheduledFor).toEqual(later(60));
    expect(o.history.at(-1)?.note).toBe('Técnico substituído');
  });

  it('não transfere OS que já está em atendimento', () => {
    const o = openOrder();
    o.assign('col-1', later(10), ACTOR, NOW);
    o.startRoute(ACTOR, later(5));
    expect(() => o.transferTo('col-2', ACTOR, later(6))).toThrow(
      BusinessRuleViolationError,
    );
  });

  it('OS cancelada não pode mais ser agendada', () => {
    const o = openOrder();
    o.cancel('Cliente desistiu', ACTOR, NOW);
    expect(() => o.assign('col-1', later(10), ACTOR, NOW)).toThrow(
      BusinessRuleViolationError,
    );
  });

  it('gera o código a partir do número', () => {
    const o = openOrder();
    o.assignNumber(42);
    expect(o.code).toBe('OS-000042');
  });
});

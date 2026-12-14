import { Clock } from '../../../shared/application/clock';
import { ForbiddenActionError } from '../../../shared/domain/domain-error';
import { CustomerRepository } from '../../customers/domain/customer.repository';
import { UserRole } from '../../identity/domain/user.entity';
import { CollaboratorRepository } from '../../workforce/domain/collaborator.repository';
import { ServiceOrder } from '../domain/service-order.entity';
import { ServiceOrderRepository } from '../domain/service-order.repository';
import {
  ServiceOrderPriority,
  ServiceOrderStatus,
} from '../domain/service-order-status';
import { ServiceOrderReadModel } from './read-model';
import { Actor, ServiceOrderCommands } from './use-cases';

/** Fakes em memória: testam a regra de permissão sem banco. */
const store = new Map<string, ServiceOrder>();
const orders = {
  findById: (id: string) => Promise.resolve(store.get(id) ?? null),
  save: (o: ServiceOrder) => Promise.resolve(void store.set(o.id, o)),
} as unknown as ServiceOrderRepository;
const readModel = {
  detail: (id: string) =>
    Promise.resolve({
      id,
      code: 'OS-000001',
      status: store.get(id)!.status,
      customer: { name: 'Cliente' },
    }),
} as unknown as ServiceOrderReadModel;
const customers = {
  findById: (id: string) =>
    Promise.resolve({ id, active: true, address: { location: null } }),
} as unknown as CustomerRepository;
const collaborators = {
  findById: (id: string) => Promise.resolve({ id, active: true }),
} as unknown as CollaboratorRepository;
const clock: Clock = { now: () => new Date('2026-12-13T12:00:00Z') };

const manager: Actor = {
  userId: 'm',
  role: UserRole.MANAGER,
  collaboratorId: null,
};
const techA: Actor = {
  userId: 'a',
  role: UserRole.TECHNICIAN,
  collaboratorId: 'col-a',
};
const techB: Actor = {
  userId: 'b',
  role: UserRole.TECHNICIAN,
  collaboratorId: 'col-b',
};

describe('ServiceOrderCommands', () => {
  const commands = new ServiceOrderCommands(
    orders,
    readModel,
    customers,
    collaborators,
    clock,
    { publish: () => undefined },
  );

  it('técnico só opera a OS atribuída a ele; gestor cancela, técnico não', async () => {
    const os = await commands.create(
      {
        title: 'Visita',
        customerId: 'c1',
        priority: ServiceOrderPriority.MEDIUM,
        estimatedMinutes: 30,
        collaboratorId: 'col-a',
        scheduledFor: '2026-12-14T10:00:00Z',
      },
      manager,
    );
    expect(os.status).toBe(ServiceOrderStatus.SCHEDULED);

    await expect(
      commands.run(os.id, { type: 'start-route' }, techB),
    ).rejects.toThrow(ForbiddenActionError);
    const moving = await commands.run(os.id, { type: 'start-route' }, techA);
    expect(moving.status).toBe(ServiceOrderStatus.EN_ROUTE);

    await expect(
      commands.run(os.id, { type: 'cancel', reason: 'x y z' }, techA),
    ).rejects.toThrow(ForbiddenActionError);
  });
});

import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { GeoPoint } from '../../../shared/domain/value-objects/geo-point.vo';
import { ServiceOrder } from '../domain/service-order.entity';
import { ServiceOrderRepository } from '../domain/service-order.repository';
import {
  ServiceOrderPriority,
  ServiceOrderStatus,
} from '../domain/service-order-status';
import {
  ServiceOrderHistoryOrmEntity,
  ServiceOrderOrmEntity,
} from './service-order.orm-entities';

const visit = (at: Date | null, lat: number | null, lng: number | null) =>
  at ? { at, location: GeoPoint.createOptional(lat, lng) } : null;

function toDomain(r: ServiceOrderOrmEntity): ServiceOrder {
  return ServiceOrder.restore({
    id: r.id,
    number: r.number,
    title: r.title,
    description: r.description,
    customerId: r.customerId,
    collaboratorId: r.collaboratorId,
    priority: r.priority as ServiceOrderPriority,
    estimatedMinutes: r.estimatedMinutes,
    scheduledFor: r.scheduledFor,
    status: r.status as ServiceOrderStatus,
    checkIn: visit(r.checkInAt, r.checkInLatitude, r.checkInLongitude),
    checkInDistanceMeters: r.checkInDistanceMeters,
    checkOut: visit(r.checkOutAt, r.checkOutLatitude, r.checkOutLongitude),
    completionNotes: r.completionNotes,
    completionReceivedBy: r.completionReceivedBy,
    cancellationReason: r.cancellationReason,
    history: [...(r.history ?? [])]
      .sort((a, b) => a.seq - b.seq)
      .map((h) => ({
        id: h.id,
        from: h.fromStatus as ServiceOrderStatus | null,
        to: h.toStatus as ServiceOrderStatus,
        at: h.at,
        byUserId: h.byUserId,
        note: h.note,
      })),
    createdBy: r.createdBy,
    createdAt: r.createdAt,
    updatedAt: r.updatedAt,
  });
}

function toOrm(o: ServiceOrder): Partial<ServiceOrderOrmEntity> {
  return {
    id: o.id,
    ...(o.number !== null && { number: o.number }),
    title: o.title,
    description: o.description,
    customerId: o.customerId,
    collaboratorId: o.collaboratorId,
    priority: o.priority,
    estimatedMinutes: o.estimatedMinutes,
    scheduledFor: o.scheduledFor,
    status: o.status,
    checkInAt: o.checkIn?.at ?? null,
    checkInLatitude: o.checkIn?.location?.latitude ?? null,
    checkInLongitude: o.checkIn?.location?.longitude ?? null,
    checkInDistanceMeters: o.checkInDistanceMeters,
    checkOutAt: o.checkOut?.at ?? null,
    checkOutLatitude: o.checkOut?.location?.latitude ?? null,
    checkOutLongitude: o.checkOut?.location?.longitude ?? null,
    completionNotes: o.completionNotes,
    completionReceivedBy: o.completionReceivedBy,
    cancellationReason: o.cancellationReason,
    createdBy: o.createdBy,
    createdAt: o.createdAt,
  };
}

@Injectable()
export class TypeOrmServiceOrderRepository extends ServiceOrderRepository {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {
    super();
  }

  async findById(id: string) {
    const row = await this.dataSource
      .getRepository(ServiceOrderOrmEntity)
      .findOne({ where: { id }, relations: { history: true } });
    return row ? toDomain(row) : null;
  }

  /** Salva a OS e os novos itens do histórico na mesma transação. */
  async save(order: ServiceOrder): Promise<void> {
    await this.dataSource.transaction(async (em) => {
      const saved = await em
        .getRepository(ServiceOrderOrmEntity)
        .save(toOrm(order));
      order.assignNumber(saved.number);

      const historyRepo = em.getRepository(ServiceOrderHistoryOrmEntity);
      const existing = await historyRepo.countBy({ serviceOrderId: order.id });
      const fresh = order.history.slice(existing).map((h, i) => ({
        id: h.id,
        serviceOrderId: order.id,
        fromStatus: h.from,
        toStatus: h.to,
        at: h.at,
        seq: existing + i,
        byUserId: h.byUserId,
        note: h.note,
      }));
      if (fresh.length) await historyRepo.insert(fresh);
    });
  }
}

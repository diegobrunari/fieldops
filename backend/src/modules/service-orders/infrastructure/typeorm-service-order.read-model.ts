import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { Brackets, DataSource, SelectQueryBuilder } from 'typeorm';
import {
  escapeLike,
  parseOrderNumber,
} from '../../../shared/application/search';
import { Paginated } from '../../../shared/application/pagination';
import {
  DashboardView,
  ServiceOrderDetailView,
  ServiceOrderFilter,
  ServiceOrderReadModel,
  ServiceOrderView,
} from '../application/read-model';
import {
  ServiceOrderPriority,
  ServiceOrderStatus,
} from '../domain/service-order-status';
import {
  ServiceOrderHistoryOrmEntity,
  ServiceOrderOrmEntity,
} from './service-order.orm-entities';

const OPEN_STATUSES = [
  ServiceOrderStatus.OPEN,
  ServiceOrderStatus.SCHEDULED,
  ServiceOrderStatus.EN_ROUTE,
  ServiceOrderStatus.IN_PROGRESS,
];

function toView(r: ServiceOrderOrmEntity): ServiceOrderView {
  const c = r.customer!;
  const compl = c.complement ? ` - ${c.complement}` : '';
  return {
    id: r.id,
    number: r.number,
    code: `OS-${String(r.number).padStart(6, '0')}`,
    title: r.title,
    description: r.description,
    priority: r.priority as ServiceOrderPriority,
    status: r.status as ServiceOrderStatus,
    estimatedMinutes: r.estimatedMinutes,
    scheduledFor: r.scheduledFor?.toISOString() ?? null,
    customer: {
      id: c.id,
      name: c.name,
      phone: c.phone,
      address: `${c.street}, ${c.number}${compl} - ${c.district}, ${c.city}/${c.state}`,
      latitude: c.latitude,
      longitude: c.longitude,
    },
    collaborator: r.collaborator
      ? { id: r.collaborator.id, name: r.collaborator.name }
      : null,
    checkIn: r.checkInAt
      ? {
          at: r.checkInAt.toISOString(),
          latitude: r.checkInLatitude,
          longitude: r.checkInLongitude,
          distanceMeters: r.checkInDistanceMeters,
        }
      : null,
    checkOut: r.checkOutAt
      ? {
          at: r.checkOutAt.toISOString(),
          latitude: r.checkOutLatitude,
          longitude: r.checkOutLongitude,
        }
      : null,
    workedMinutes:
      r.checkInAt && r.checkOutAt
        ? Math.round((r.checkOutAt.getTime() - r.checkInAt.getTime()) / 60_000)
        : null,
    completionNotes: r.completionNotes,
    completionReceivedBy: r.completionReceivedBy,
    cancellationReason: r.cancellationReason,
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
  };
}

/** Implementação do lado de leitura com JOINs entre contextos (ver read-model.ts). */
@Injectable()
export class TypeOrmServiceOrderReadModel extends ServiceOrderReadModel {
  constructor(@InjectDataSource() private readonly ds: DataSource) {
    super();
  }

  private base(): SelectQueryBuilder<ServiceOrderOrmEntity> {
    return this.ds
      .getRepository(ServiceOrderOrmEntity)
      .createQueryBuilder('o')
      .innerJoinAndSelect('o.customer', 'cu')
      .leftJoinAndSelect('o.collaborator', 'co');
  }

  async list(f: ServiceOrderFilter): Promise<Paginated<ServiceOrderView>> {
    const qb = this.base();
    if (f.status?.length)
      qb.andWhere('o.status IN (:...status)', { status: f.status });
    if (f.collaboratorId)
      qb.andWhere('o.collaborator_id = :col', { col: f.collaboratorId });
    if (f.customerId)
      qb.andWhere('o.customer_id = :cus', { cus: f.customerId });
    if (f.from) qb.andWhere('o.scheduled_for >= :from', { from: f.from });
    if (f.to) qb.andWhere('o.scheduled_for < :to', { to: f.to });
    if (f.search) {
      const term = f.search.trim();
      const num = parseOrderNumber(term);
      qb.andWhere(
        new Brackets((w) => {
          w.where('o.title ILIKE :s', { s: `%${escapeLike(term)}%` }).orWhere(
            'cu.name ILIKE :s',
            { s: `%${escapeLike(term)}%` },
          );
          if (num !== null) w.orWhere('o.number = :num', { num });
        }),
      );
    }
    const [rows, total] = await qb
      // Sem data agendada (OPEN) primeiro, depois cronológico; desempate pelo número.
      .orderBy('o.scheduled_for', 'ASC', 'NULLS FIRST')
      .addOrderBy('o.number', 'DESC')
      .skip((f.page - 1) * f.pageSize)
      .take(f.pageSize)
      .getManyAndCount();
    return {
      items: rows.map(toView),
      total,
      page: f.page,
      pageSize: f.pageSize,
    };
  }

  async detail(id: string): Promise<ServiceOrderDetailView | null> {
    const row = await this.base().where('o.id = :id', { id }).getOne();
    if (!row) return null;
    const history = await this.ds
      .getRepository(ServiceOrderHistoryOrmEntity)
      .createQueryBuilder('h')
      .leftJoinAndSelect('h.byUser', 'u')
      .where('h.service_order_id = :id', { id })
      .orderBy('h.at', 'ASC')
      .addOrderBy('h.seq', 'ASC')
      .getMany();
    return {
      ...toView(row),
      history: history.map((h) => ({
        id: h.id,
        from: h.fromStatus as ServiceOrderStatus | null,
        to: h.toStatus as ServiceOrderStatus,
        at: h.at.toISOString(),
        byUser: h.byUser?.name ?? 'Sistema',
        note: h.note,
      })),
    };
  }

  async dashboard(
    dayStart: Date,
    dayEnd: Date,
    now: Date,
  ): Promise<DashboardView> {
    const repo = this.ds.getRepository(ServiceOrderOrmEntity);

    const countsRows: { status: string; count: string }[] = await repo
      .createQueryBuilder('o')
      .select('o.status', 'status')
      .addSelect('COUNT(*)', 'count')
      .groupBy('o.status')
      .getRawMany();
    const countsByStatus = Object.fromEntries(
      Object.values(ServiceOrderStatus).map((s) => [s, 0]),
    ) as Record<ServiceOrderStatus, number>;
    for (const r of countsRows)
      countsByStatus[r.status as ServiceOrderStatus] = Number(r.count);

    const today = await repo
      .createQueryBuilder('o')
      .select(
        `COUNT(*) FILTER (WHERE o.scheduled_for >= :ds AND o.scheduled_for < :de)`,
        'scheduled',
      )
      .addSelect(
        `COUNT(*) FILTER (WHERE o.check_out_at >= :ds AND o.check_out_at < :de)`,
        'completed',
      )
      .addSelect(
        `COUNT(*) FILTER (WHERE o.status IN ('SCHEDULED','EN_ROUTE') AND o.scheduled_for < :now)`,
        'late',
      )
      .setParameters({ ds: dayStart, de: dayEnd, now })
      .getRawOne<{ scheduled: string; completed: string; late: string }>();

    const avg = await repo
      .createQueryBuilder('o')
      .select(
        'AVG(EXTRACT(EPOCH FROM (o.check_out_at - o.check_in_at)) / 60)',
        'avg',
      )
      .where('o.check_out_at >= :since', {
        since: new Date(now.getTime() - 30 * 24 * 3600_000),
      })
      .andWhere('o.check_in_at IS NOT NULL')
      .getRawOne<{ avg: string | null }>();

    const workloadRows: {
      id: string;
      name: string;
      open: string;
      done: string;
    }[] = await this.ds
      .createQueryBuilder()
      .select('co.id', 'id')
      .addSelect('co.name', 'name')
      .addSelect(`COUNT(o.id) FILTER (WHERE o.status IN (:...open))`, 'open')
      .addSelect(
        `COUNT(o.id) FILTER (WHERE o.check_out_at >= :ds AND o.check_out_at < :de)`,
        'done',
      )
      .from('collaborators', 'co')
      .leftJoin('service_orders', 'o', 'o.collaborator_id = co.id')
      .where('co.active = true')
      .groupBy('co.id')
      .addGroupBy('co.name')
      .orderBy('co.name', 'ASC')
      .setParameters({ open: OPEN_STATUSES, ds: dayStart, de: dayEnd })
      .getRawMany();

    const upcoming = await this.base()
      .where('o.status IN (:...st)', {
        st: [
          ServiceOrderStatus.SCHEDULED,
          ServiceOrderStatus.EN_ROUTE,
          ServiceOrderStatus.IN_PROGRESS,
        ],
      })
      .orderBy('o.scheduled_for', 'ASC')
      .take(10)
      .getMany();

    return {
      countsByStatus,
      today: {
        scheduled: Number(today?.scheduled ?? 0),
        completed: Number(today?.completed ?? 0),
        late: Number(today?.late ?? 0),
      },
      avgWorkedMinutesLast30Days: avg?.avg ? Math.round(Number(avg.avg)) : null,
      workload: workloadRows.map((w) => ({
        collaboratorId: w.id,
        name: w.name,
        open: Number(w.open),
        completedToday: Number(w.done),
      })),
      upcoming: upcoming.map(toView),
    };
  }
}

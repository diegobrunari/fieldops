import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  IsNull,
  Not,
  PrimaryColumn,
  Repository,
  UpdateDateColumn,
} from 'typeorm';
import { escapeLike } from '../../../shared/application/search';
import { Paginated } from '../../../shared/application/pagination';
import { Email } from '../../../shared/domain/value-objects/email.vo';
import { GeoPoint } from '../../../shared/domain/value-objects/geo-point.vo';
import { Collaborator } from '../domain/collaborator.entity';
import {
  CollaboratorFilter,
  CollaboratorRepository,
} from '../domain/collaborator.repository';

@Entity({ name: 'collaborators' })
export class CollaboratorOrmEntity {
  @PrimaryColumn('uuid') id!: string;
  @Column({ length: 120 }) name!: string;
  @Index({ unique: true }) @Column({ length: 160 }) email!: string;
  @Column({ type: 'varchar', length: 30, nullable: true }) phone!:
    string | null;
  @Column({ name: 'job_title', length: 80 }) jobTitle!: string;
  @Column('text', { array: true, default: () => "'{}'" }) skills!: string[];
  @Index() @Column({ default: true }) active!: boolean;
  @Column({ name: 'last_latitude', type: 'double precision', nullable: true })
  lastLatitude!: number | null;
  @Column({ name: 'last_longitude', type: 'double precision', nullable: true })
  lastLongitude!: number | null;
  @Column({ name: 'last_location_at', type: 'timestamptz', nullable: true })
  lastLocationAt!: Date | null;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}

const Mapper = {
  toDomain(r: CollaboratorOrmEntity): Collaborator {
    return Collaborator.restore({
      id: r.id,
      name: r.name,
      email: Email.create(r.email),
      phone: r.phone,
      jobTitle: r.jobTitle,
      skills: r.skills ?? [],
      active: r.active,
      lastLocation: GeoPoint.createOptional(r.lastLatitude, r.lastLongitude),
      lastLocationAt: r.lastLocationAt,
      createdAt: r.createdAt,
      updatedAt: r.updatedAt,
    });
  },
  toOrm(c: Collaborator): CollaboratorOrmEntity {
    return Object.assign(new CollaboratorOrmEntity(), {
      id: c.id,
      name: c.name,
      email: c.email.value,
      phone: c.phone,
      jobTitle: c.jobTitle,
      skills: c.skills,
      active: c.active,
      lastLatitude: c.lastLocation?.latitude ?? null,
      lastLongitude: c.lastLocation?.longitude ?? null,
      lastLocationAt: c.lastLocationAt,
      createdAt: c.createdAt,
      updatedAt: c.updatedAt,
    });
  },
};

@Injectable()
export class TypeOrmCollaboratorRepository extends CollaboratorRepository {
  constructor(
    @InjectRepository(CollaboratorOrmEntity)
    private readonly repo: Repository<CollaboratorOrmEntity>,
  ) {
    super();
  }

  async findById(id: string) {
    const row = await this.repo.findOneBy({ id });
    return row ? Mapper.toDomain(row) : null;
  }

  async findByEmail(email: string) {
    const row = await this.repo.findOneBy({
      email: email.trim().toLowerCase(),
    });
    return row ? Mapper.toDomain(row) : null;
  }

  async list(filter: CollaboratorFilter): Promise<Paginated<Collaborator>> {
    const qb = this.repo.createQueryBuilder('c');
    if (filter.search) {
      qb.andWhere(
        '(c.name ILIKE :s OR c.email ILIKE :s OR c.job_title ILIKE :s)',
        {
          s: `%${escapeLike(filter.search)}%`,
        },
      );
    }
    if (filter.active !== undefined)
      qb.andWhere('c.active = :active', { active: filter.active });
    const [rows, total] = await qb
      .orderBy('c.name', 'ASC')
      .skip((filter.page - 1) * filter.pageSize)
      .take(filter.pageSize)
      .getManyAndCount();
    return {
      items: rows.map((r) => Mapper.toDomain(r)),
      total,
      page: filter.page,
      pageSize: filter.pageSize,
    };
  }

  async listWithLocation() {
    const rows = await this.repo.find({
      where: { active: true, lastLatitude: Not(IsNull()) },
      order: { name: 'ASC' },
    });
    return rows.map((r) => Mapper.toDomain(r));
  }

  async save(collaborator: Collaborator) {
    await this.repo.save(Mapper.toOrm(collaborator));
  }
}

import {
  Column,
  CreateDateColumn,
  Entity,
  Generated,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryColumn,
  UpdateDateColumn,
} from 'typeorm';
import { CustomerOrmEntity } from '../../customers/infrastructure/customer.orm-entity';
import { UserOrmEntity } from '../../identity/infrastructure/user.orm-entity';
import { CollaboratorOrmEntity } from '../../workforce/infrastructure/collaborator.persistence';

@Entity({ name: 'service_orders' })
export class ServiceOrderOrmEntity {
  @PrimaryColumn('uuid') id!: string;

  @Index({ unique: true })
  @Column({ type: 'int' })
  @Generated('increment')
  number!: number;

  @Column({ length: 160 }) title!: string;
  @Column({ type: 'text', nullable: true }) description!: string | null;

  @Index() @Column({ name: 'customer_id', type: 'uuid' }) customerId!: string;
  @ManyToOne(() => CustomerOrmEntity)
  @JoinColumn({ name: 'customer_id' })
  customer?: CustomerOrmEntity;

  @Index()
  @Column({ name: 'collaborator_id', type: 'uuid', nullable: true })
  collaboratorId!: string | null;
  @ManyToOne(() => CollaboratorOrmEntity, { nullable: true })
  @JoinColumn({ name: 'collaborator_id' })
  collaborator?: CollaboratorOrmEntity | null;

  @Column({ type: 'varchar', length: 10 }) priority!: string;
  @Column({ name: 'estimated_minutes', type: 'int' }) estimatedMinutes!: number;
  @Column({ name: 'scheduled_for', type: 'timestamptz', nullable: true })
  scheduledFor!: Date | null;
  @Index() @Column({ type: 'varchar', length: 15 }) status!: string;

  @Column({ name: 'check_in_at', type: 'timestamptz', nullable: true })
  checkInAt!: Date | null;
  @Column({
    name: 'check_in_latitude',
    type: 'double precision',
    nullable: true,
  })
  checkInLatitude!: number | null;
  @Column({
    name: 'check_in_longitude',
    type: 'double precision',
    nullable: true,
  })
  checkInLongitude!: number | null;
  @Column({ name: 'check_in_distance_m', type: 'int', nullable: true })
  checkInDistanceMeters!: number | null;
  @Column({ name: 'check_out_at', type: 'timestamptz', nullable: true })
  checkOutAt!: Date | null;
  @Column({
    name: 'check_out_latitude',
    type: 'double precision',
    nullable: true,
  })
  checkOutLatitude!: number | null;
  @Column({
    name: 'check_out_longitude',
    type: 'double precision',
    nullable: true,
  })
  checkOutLongitude!: number | null;

  @Column({ name: 'completion_notes', type: 'text', nullable: true })
  completionNotes!: string | null;

  @Column({
    name: 'completion_received_by',
    type: 'varchar',
    length: 120,
    nullable: true,
  })
  completionReceivedBy!: string | null;
  @Column({ name: 'cancellation_reason', type: 'text', nullable: true })
  cancellationReason!: string | null;

  @Column({ name: 'created_by', type: 'uuid' }) createdBy!: string;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;

  @OneToMany(() => ServiceOrderHistoryOrmEntity, (h) => h.serviceOrder)
  history!: ServiceOrderHistoryOrmEntity[];
}

@Entity({ name: 'service_order_history' })
export class ServiceOrderHistoryOrmEntity {
  @PrimaryColumn('uuid') id!: string;

  @Index()
  @Column({ name: 'service_order_id', type: 'uuid' })
  serviceOrderId!: string;
  @ManyToOne(() => ServiceOrderOrmEntity, (o) => o.history, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'service_order_id' })
  serviceOrder?: ServiceOrderOrmEntity;

  @Column({ name: 'from_status', type: 'varchar', length: 15, nullable: true })
  fromStatus!: string | null;
  @Column({ name: 'to_status', type: 'varchar', length: 15 }) toStatus!: string;
  @Column({ type: 'timestamptz' }) at!: Date;
  /** Posição no histórico (desempata eventos do mesmo instante). */
  @Column({ type: 'int' }) seq!: number;

  @Column({ name: 'by_user_id', type: 'uuid' }) byUserId!: string;
  @ManyToOne(() => UserOrmEntity)
  @JoinColumn({ name: 'by_user_id' })
  byUser?: UserOrmEntity;

  @Column({ type: 'text', nullable: true }) note!: string | null;
}

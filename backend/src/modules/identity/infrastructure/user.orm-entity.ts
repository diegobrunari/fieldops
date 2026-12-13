import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryColumn,
} from 'typeorm';

/** Modelo de persistência (TypeORM). Separado do agregado de domínio de propósito. */
@Entity({ name: 'users' })
export class UserOrmEntity {
  @PrimaryColumn('uuid')
  id!: string;

  @Column({ length: 120 })
  name!: string;

  @Index({ unique: true })
  @Column({ length: 160 })
  email!: string;

  @Column({ name: 'password_hash', length: 100 })
  passwordHash!: string;

  @Column({ type: 'varchar', length: 20 })
  role!: string;

  @Column({ default: true })
  active!: boolean;

  @Index({ unique: true, where: 'collaborator_id IS NOT NULL' })
  @Column({ name: 'collaborator_id', type: 'uuid', nullable: true })
  collaboratorId!: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
}

import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity({ name: 'customers' })
export class CustomerOrmEntity {
  @PrimaryColumn('uuid') id!: string;
  @Index() @Column({ length: 160 }) name!: string;
  @Index({ unique: true, where: 'document IS NOT NULL' })
  @Column({ type: 'varchar', length: 14, nullable: true })
  document!: string | null;
  @Column({ type: 'varchar', length: 160, nullable: true }) email!:
    string | null;
  @Column({ type: 'varchar', length: 30, nullable: true }) phone!:
    string | null;
  @Column({ length: 160 }) street!: string;
  @Column({ length: 20 }) number!: string;
  @Column({ type: 'varchar', length: 80, nullable: true }) complement!:
    string | null;
  @Column({ length: 80 }) district!: string;
  @Column({ length: 80 }) city!: string;
  @Column({ length: 2 }) state!: string;
  @Column({ name: 'zip_code', length: 8 }) zipCode!: string;
  @Column({ type: 'double precision', nullable: true }) latitude!:
    number | null;
  @Column({ type: 'double precision', nullable: true }) longitude!:
    number | null;
  @Column({ type: 'text', nullable: true }) notes!: string | null;
  @Column({ default: true }) active!: boolean;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}

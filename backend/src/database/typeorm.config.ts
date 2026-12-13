import { join } from 'node:path';
import type { DataSourceOptions } from 'typeorm';
import { CustomerOrmEntity } from '../modules/customers/infrastructure/customer.orm-entity';
import { UserOrmEntity } from '../modules/identity/infrastructure/user.orm-entity';
import {
  ServiceOrderHistoryOrmEntity,
  ServiceOrderOrmEntity,
} from '../modules/service-orders/infrastructure/service-order.orm-entities';
import { CollaboratorOrmEntity } from '../modules/workforce/infrastructure/collaborator.persistence';

export interface DbEnv {
  DB_HOST: string;
  DB_PORT: number;
  DB_USER: string;
  DB_PASSWORD: string;
  DB_NAME: string;
}

/** O schema é criado por migrations (rodam sozinhas no boot da API). */
export function buildDataSourceOptions(env: DbEnv): DataSourceOptions {
  return {
    type: 'postgres',
    host: env.DB_HOST,
    port: env.DB_PORT,
    username: env.DB_USER,
    password: env.DB_PASSWORD,
    database: env.DB_NAME,
    entities: [
      UserOrmEntity,
      CollaboratorOrmEntity,
      CustomerOrmEntity,
      ServiceOrderOrmEntity,
      ServiceOrderHistoryOrmEntity,
    ],
    migrations: [join(__dirname, 'migrations', '*.{ts,js}')],
    migrationsRun: true,
    synchronize: false,
  };
}

import 'reflect-metadata';
import { config } from 'dotenv';
import { DataSource } from 'typeorm';
import { buildDataSourceOptions } from './typeorm.config';

/** Usado só pela CLI do TypeORM para gerar/rodar migrations. */
config();

export default new DataSource({
  ...buildDataSourceOptions({
    DB_HOST: process.env.DB_HOST ?? 'localhost',
    DB_PORT: Number(process.env.DB_PORT ?? 5432),
    DB_USER: process.env.DB_USER ?? 'fieldops',
    DB_PASSWORD: process.env.DB_PASSWORD ?? 'fieldops',
    DB_NAME: process.env.DB_NAME ?? 'fieldops',
  }),
  migrationsRun: false,
});

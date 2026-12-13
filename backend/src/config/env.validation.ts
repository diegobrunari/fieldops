import { plainToInstance, Transform } from 'class-transformer';
import {
  IsEmail,
  IsInt,
  IsString,
  MinLength,
  validateSync,
} from 'class-validator';

/** Variáveis de ambiente validadas no boot: se algo estiver errado, a API nem sobe. */
export class AppConfig {
  @Transform(({ value }) => Number(value)) @IsInt() PORT = 3000;

  @IsString() DB_HOST = 'localhost';
  @Transform(({ value }) => Number(value)) @IsInt() DB_PORT = 5432;
  @IsString() DB_USER = 'fieldops';
  @IsString() DB_PASSWORD = 'fieldops';
  @IsString() DB_NAME = 'fieldops';

  @IsString() @MinLength(32) JWT_SECRET!: string;
  @IsString() CORS_ORIGIN = 'http://localhost:4200';

  @IsEmail() ADMIN_EMAIL = 'admin@fieldops.local';
  @IsString() @MinLength(8) ADMIN_PASSWORD = 'Admin@123';
  @Transform(({ value }) => value === true || value === 'true') SEED_DEMO_DATA =
    true;
}

export function validateEnv(raw: Record<string, unknown>): AppConfig {
  const config = plainToInstance(AppConfig, raw, { exposeDefaultValues: true });
  const errors = validateSync(config);
  if (errors.length) {
    const details = errors
      .map((e) => Object.values(e.constraints ?? {}).join(', '))
      .join('; ');
    throw new Error(`Configuração de ambiente inválida: ${details}`);
  }
  return config;
}

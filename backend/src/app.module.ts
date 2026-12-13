import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AppConfig, validateEnv } from './config/env.validation';
import { SeedModule } from './database/seed.module';
import { buildDataSourceOptions } from './database/typeorm.config';
import { CustomersModule } from './modules/customers/customers.module';
import { IdentityModule } from './modules/identity/identity.module';
import { ServiceOrdersModule } from './modules/service-orders/service-orders.module';
import { WorkforceModule } from './modules/workforce/workforce.module';
import { SharedModule } from './shared/shared.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate: validateEnv }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<AppConfig, true>) =>
        buildDataSourceOptions({
          DB_HOST: config.get('DB_HOST', { infer: true }),
          DB_PORT: config.get('DB_PORT', { infer: true }),
          DB_USER: config.get('DB_USER', { infer: true }),
          DB_PASSWORD: config.get('DB_PASSWORD', { infer: true }),
          DB_NAME: config.get('DB_NAME', { infer: true }),
        }),
    }),
    SharedModule,
    IdentityModule,
    WorkforceModule,
    CustomersModule,
    ServiceOrdersModule,
    SeedModule,
  ],
})
export class AppModule {}

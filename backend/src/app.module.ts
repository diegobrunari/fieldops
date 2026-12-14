import { ApolloDriver, ApolloDriverConfig } from '@nestjs/apollo';
import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { GraphQLModule } from '@nestjs/graphql';
import type { Context } from 'graphql-ws';
import { TypeOrmModule } from '@nestjs/typeorm';
import { join } from 'node:path';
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
    /**
     * GraphQL code-first: os tipos são classes TypeScript com decorators e o
     * schema é gerado a partir delas (salvo em schema.gql para consulta).
     * Endpoint único: POST /api/graphql. Em GET, abre o GraphiQL para explorar.
     * Subscriptions (painel ao vivo) usam WebSocket (protocolo graphql-ws) no
     * mesmo endereço; o token vai em connectionParams.authorization e é posto
     * num "req" com headers, para o JwtAuthGuard validar igual a uma query.
     */
    GraphQLModule.forRoot<ApolloDriverConfig>({
      driver: ApolloDriver,
      path: '/graphql',
      useGlobalPrefix: true,
      autoSchemaFile: join(process.cwd(), 'schema.gql'),
      sortSchema: true,
      playground: false,
      graphiql: true,
      includeStacktraceInErrorResponses: false,
      subscriptions: {
        'graphql-ws': {
          path: '/api/graphql',
          onConnect: (ctx: Context) => {
            const extra = ctx.extra as { authorization?: string };
            const auth = ctx.connectionParams?.authorization;
            extra.authorization = typeof auth === 'string' ? auth : undefined;
          },
        },
      },
      context: ({
        req,
        extra,
      }: {
        req?: unknown;
        extra?: { authorization?: string };
      }) => ({
        req: req ?? { headers: { authorization: extra?.authorization } },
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

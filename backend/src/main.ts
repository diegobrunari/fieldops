import { Logger, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import helmet from 'helmet';
import { AppModule } from './app.module';
import type { AppConfig } from './config/env.validation';
import { DomainExceptionFilter } from './shared/presentation/domain-exception.filter';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { bufferLogs: true });
  const config = app.get<ConfigService<AppConfig, true>>(ConfigService);

  app.setGlobalPrefix('api');
  // CSP desligada: o GraphiQL (IDE do GraphQL) carrega scripts de CDN. A API só
  // devolve JSON, então a CSP aqui protegeria pouco; os demais headers ficam.
  app.use(helmet({ contentSecurityPolicy: false }));
  app.enableCors({
    origin: config
      .get('CORS_ORIGIN', { infer: true })
      .split(',')
      .map((o) => o.trim()),
    credentials: false,
  });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true, // remove campos não declarados no input (evita mass assignment)
      forbidNonWhitelisted: true, // ...e rejeita a requisição se vierem
      transform: true,
    }),
  );
  app.useGlobalFilters(new DomainExceptionFilter());
  app.enableShutdownHooks();

  const port = config.get('PORT', { infer: true });
  await app.listen(port);
  Logger.log(
    `GraphQL em http://localhost:${port}/api/graphql (GraphiQL no navegador)`,
    'Bootstrap',
  );
}
void bootstrap();

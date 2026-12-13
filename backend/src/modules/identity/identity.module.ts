import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { TypeOrmModule } from '@nestjs/typeorm';
import type { AppConfig } from '../../config/env.validation';
import {
  CreateUserUseCase,
  EnsureAdminUseCase,
  GetUserUseCase,
  LoginUseCase,
  SetCollaboratorAccessActiveUseCase,
} from './application/use-cases';
import { PasswordHasher, TokenService, UserRepository } from './domain/ports';
import {
  BcryptPasswordHasher,
  JwtTokenService,
  TypeOrmUserRepository,
} from './infrastructure/adapters';
import { UserOrmEntity } from './infrastructure/user.orm-entity';
import { JwtAuthGuard, RolesGuard } from './presentation/auth.guards';
import { AuthController } from './presentation/identity.controllers';

/** Login, usuários e permissões. Os guards valem para a API inteira. */
@Module({
  imports: [
    TypeOrmModule.forFeature([UserOrmEntity]),
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<AppConfig, true>) => ({
        secret: config.get('JWT_SECRET', { infer: true }),
        signOptions: { expiresIn: '8h' },
      }),
    }),
  ],
  controllers: [AuthController],
  providers: [
    { provide: UserRepository, useClass: TypeOrmUserRepository },
    { provide: PasswordHasher, useClass: BcryptPasswordHasher },
    { provide: TokenService, useClass: JwtTokenService },
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
    CreateUserUseCase,
    LoginUseCase,
    GetUserUseCase,
    SetCollaboratorAccessActiveUseCase,
    EnsureAdminUseCase,
  ],
  exports: [
    CreateUserUseCase,
    SetCollaboratorAccessActiveUseCase,
    EnsureAdminUseCase,
    UserRepository,
  ],
})
export class IdentityModule {}

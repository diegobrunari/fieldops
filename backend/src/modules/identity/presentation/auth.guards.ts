import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { TokenService, UserRepository } from '../domain/ports';
import { UserRole } from '../domain/user.entity';
import { AuthUser, IS_PUBLIC_KEY, ROLES_KEY } from './auth.decorators';

/**
 * Guard global de autenticação (JWT Bearer). Não usamos Passport: para um único
 * mecanismo (JWT) um guard de ~30 linhas é mais simples de entender e testar.
 *
 * Além de validar a assinatura, recarrega o usuário do banco a cada requisição:
 * se ele foi desativado (ou teve papel alterado) o token antigo deixa de valer
 * imediatamente. Custo: 1 SELECT por PK por requisição (aceitável; cache é evolução).
 */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly tokens: TokenService,
    private readonly users: UserRepository,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const req = context
      .switchToHttp()
      .getRequest<Request & { user?: AuthUser }>();
    const [type, token] = (req.headers.authorization ?? '').split(' ');
    if (type !== 'Bearer' || !token)
      throw new UnauthorizedException('Token ausente');

    let userId: string;
    try {
      userId = (await this.tokens.verify(token)).sub;
    } catch {
      throw new UnauthorizedException('Token inválido ou expirado');
    }
    const user = await this.users.findById(userId);
    if (!user || !user.active) {
      throw new UnauthorizedException('Usuário inativo ou inexistente');
    }
    req.user = {
      id: user.id,
      name: user.name,
      email: user.email.value,
      role: user.role,
      collaboratorId: user.collaboratorId,
    };
    return true;
  }
}

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const roles = this.reflector.getAllAndOverride<UserRole[] | undefined>(
      ROLES_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (!roles?.length) return true;
    const user = context.switchToHttp().getRequest<{ user?: AuthUser }>().user;
    if (!user || !roles.includes(user.role)) {
      throw new ForbiddenException('Seu perfil não tem acesso a este recurso');
    }
    return true;
  }
}

import {
  createParamDecorator,
  ExecutionContext,
  SetMetadata,
} from '@nestjs/common';
import { UserRole } from '../domain/user.entity';

export const IS_PUBLIC_KEY = 'isPublic';
export const ROLES_KEY = 'roles';

/** Usuário autenticado disponível em request.user (vindo do JWT). */
export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  collaboratorId: string | null;
}

/** Marca rota como pública (o AuthGuard global é "deny by default"). */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);

/** Restringe a rota a papéis específicos (checagem grossa; a fina fica no caso de uso). */
export const Roles = (...roles: UserRole[]) => SetMetadata(ROLES_KEY, roles);

export const CurrentUser = createParamDecorator(
  (_: unknown, ctx: ExecutionContext): AuthUser => {
    return ctx.switchToHttp().getRequest<{ user: AuthUser }>().user;
  },
);

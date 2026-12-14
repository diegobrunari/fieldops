import {
  createParamDecorator,
  ExecutionContext,
  SetMetadata,
} from '@nestjs/common';
import { GqlExecutionContext } from '@nestjs/graphql';
import { UserRole } from '../domain/user.entity';

export const IS_PUBLIC_KEY = 'isPublic';
export const ROLES_KEY = 'roles';

/** Usuário autenticado disponível em req.user (vindo do JWT). */
export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  collaboratorId: string | null;
}

/** Marca a operação como pública (o AuthGuard global é "deny by default"). */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);

/** Restringe a operação a papéis específicos (checagem grossa; a fina fica no caso de uso). */
export const Roles = (...roles: UserRole[]) => SetMetadata(ROLES_KEY, roles);

/** Requisição HTTP por trás de uma operação GraphQL (o Apollo a põe no contexto). */
export function requestOf(ctx: ExecutionContext): {
  headers: Record<string, string | string[] | undefined>;
  user?: AuthUser;
} {
  return GqlExecutionContext.create(ctx).getContext<{
    req: ReturnType<typeof requestOf>;
  }>().req;
}

export const CurrentUser = createParamDecorator(
  (_: unknown, ctx: ExecutionContext): AuthUser => requestOf(ctx).user!,
);

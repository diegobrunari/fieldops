import { User } from '../domain/user.entity';

/** Representação pública do usuário — nunca expõe passwordHash. */
export interface UserView {
  id: string;
  name: string;
  email: string;
  role: string;
  active: boolean;
  collaboratorId: string | null;
  createdAt: string;
}

export function toUserView(user: User): UserView {
  return {
    id: user.id,
    name: user.name,
    email: user.email.value,
    role: user.role,
    active: user.active,
    collaboratorId: user.collaboratorId,
    createdAt: user.createdAt.toISOString(),
  };
}

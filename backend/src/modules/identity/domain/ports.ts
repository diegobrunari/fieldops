import { User } from './user.entity';

/**
 * Portas do contexto Identity. São classes abstratas (e não interfaces) porque
 * servem diretamente como token de injeção do Nest — pragmatismo em vez de
 * Symbol tokens + @Inject em todo lugar.
 */
export abstract class UserRepository {
  abstract findById(id: string): Promise<User | null>;
  abstract findByEmail(email: string): Promise<User | null>;
  abstract findByCollaboratorId(collaboratorId: string): Promise<User | null>;
  abstract list(): Promise<User[]>;
  abstract count(): Promise<number>;
  abstract save(user: User): Promise<void>;
}

export abstract class PasswordHasher {
  abstract hash(plain: string): Promise<string>;
  abstract compare(plain: string, hash: string): Promise<boolean>;
}

export interface TokenPayload {
  sub: string;
  name: string;
  email: string;
  role: string;
  collaboratorId: string | null;
}

export abstract class TokenService {
  abstract sign(payload: TokenPayload): Promise<string>;
  abstract verify(token: string): Promise<TokenPayload>;
}

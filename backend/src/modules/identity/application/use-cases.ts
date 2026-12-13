import { Injectable } from '@nestjs/common';
import { Clock } from '../../../shared/application/clock';
import {
  ConflictError,
  EntityNotFoundError,
  InvalidArgumentError,
  InvalidCredentialsError,
} from '../../../shared/domain/domain-error';
import { PasswordHasher, TokenService, UserRepository } from '../domain/ports';
import { User, UserRole } from '../domain/user.entity';
import { toUserView, UserView } from './user.view';

export interface CreateUserCommand {
  name: string;
  email: string;
  password: string;
  role: UserRole;
  collaboratorId?: string | null;
}

/** Cria uma conta de acesso (usado pelo seed e ao cadastrar técnico com senha). */
@Injectable()
export class CreateUserUseCase {
  constructor(
    private readonly users: UserRepository,
    private readonly hasher: PasswordHasher,
    private readonly clock: Clock,
  ) {}

  async execute(cmd: CreateUserCommand): Promise<UserView> {
    if ((cmd.password ?? '').length < 8) {
      throw new InvalidArgumentError('Senha deve ter ao menos 8 caracteres');
    }
    if (await this.users.findByEmail(cmd.email)) {
      throw new ConflictError('Já existe um usuário com este e-mail');
    }
    const user = User.create(
      { ...cmd, passwordHash: await this.hasher.hash(cmd.password) },
      this.clock.now(),
    );
    await this.users.save(user);
    return toUserView(user);
  }
}

@Injectable()
export class LoginUseCase {
  constructor(
    private readonly users: UserRepository,
    private readonly hasher: PasswordHasher,
    private readonly tokens: TokenService,
  ) {}

  async execute(email: string, password: string) {
    const user = await this.users.findByEmail(email);
    // Mesma mensagem para "não existe" e "senha errada".
    if (
      !user ||
      !user.active ||
      !(await this.hasher.compare(password, user.passwordHash))
    ) {
      throw new InvalidCredentialsError();
    }
    const accessToken = await this.tokens.sign({
      sub: user.id,
      name: user.name,
      email: user.email.value,
      role: user.role,
      collaboratorId: user.collaboratorId,
    });
    return { accessToken, user: toUserView(user) };
  }
}

@Injectable()
export class GetUserUseCase {
  constructor(private readonly users: UserRepository) {}

  async execute(id: string): Promise<UserView> {
    const user = await this.users.findById(id);
    if (!user) throw new EntityNotFoundError('Usuário', id);
    return toUserView(user);
  }
}

/** Liga/desliga o login de um técnico junto com o cadastro de colaborador. */
@Injectable()
export class SetCollaboratorAccessActiveUseCase {
  constructor(private readonly users: UserRepository) {}

  async execute(collaboratorId: string, active: boolean): Promise<void> {
    const user = await this.users.findByCollaboratorId(collaboratorId);
    if (!user) return;
    if (active) user.activate();
    else user.deactivate();
    await this.users.save(user);
  }
}

/** Cria o admin inicial se ainda não houver usuários. */
@Injectable()
export class EnsureAdminUseCase {
  constructor(
    private readonly users: UserRepository,
    private readonly createUser: CreateUserUseCase,
  ) {}

  async execute(email: string, password: string): Promise<boolean> {
    if ((await this.users.count()) > 0) return false;
    await this.createUser.execute({
      name: 'Administrador',
      email,
      password,
      role: UserRole.ADMIN,
    });
    return true;
  }
}

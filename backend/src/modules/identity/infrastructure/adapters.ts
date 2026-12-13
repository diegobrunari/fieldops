import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcryptjs';
import { Repository } from 'typeorm';
import { Email } from '../../../shared/domain/value-objects/email.vo';
import {
  PasswordHasher,
  TokenPayload,
  TokenService,
  UserRepository,
} from '../domain/ports';
import { User, UserRole } from '../domain/user.entity';
import { UserOrmEntity } from './user.orm-entity';

const UserMapper = {
  toDomain(row: UserOrmEntity): User {
    return User.restore({
      id: row.id,
      name: row.name,
      email: Email.create(row.email),
      passwordHash: row.passwordHash,
      role: row.role as UserRole,
      active: row.active,
      collaboratorId: row.collaboratorId,
      createdAt: row.createdAt,
    });
  },
  toOrm(user: User): UserOrmEntity {
    const row = new UserOrmEntity();
    row.id = user.id;
    row.name = user.name;
    row.email = user.email.value;
    row.passwordHash = user.passwordHash;
    row.role = user.role;
    row.active = user.active;
    row.collaboratorId = user.collaboratorId;
    row.createdAt = user.createdAt;
    return row;
  },
};

@Injectable()
export class TypeOrmUserRepository extends UserRepository {
  constructor(
    @InjectRepository(UserOrmEntity)
    private readonly repo: Repository<UserOrmEntity>,
  ) {
    super();
  }

  async findById(id: string) {
    const row = await this.repo.findOneBy({ id });
    return row ? UserMapper.toDomain(row) : null;
  }

  async findByEmail(email: string) {
    const row = await this.repo.findOneBy({
      email: email.trim().toLowerCase(),
    });
    return row ? UserMapper.toDomain(row) : null;
  }

  async findByCollaboratorId(collaboratorId: string) {
    const row = await this.repo.findOneBy({ collaboratorId });
    return row ? UserMapper.toDomain(row) : null;
  }

  async list() {
    const rows = await this.repo.find({ order: { name: 'ASC' } });
    return rows.map((r) => UserMapper.toDomain(r));
  }

  count() {
    return this.repo.count();
  }

  async save(user: User) {
    await this.repo.save(UserMapper.toOrm(user));
  }
}

/** bcryptjs (JS puro): sem binário nativo, evita dor de cabeça de build no Windows/Node novo. */
@Injectable()
export class BcryptPasswordHasher extends PasswordHasher {
  private static readonly ROUNDS = 10;

  hash(plain: string) {
    return bcrypt.hash(plain, BcryptPasswordHasher.ROUNDS);
  }

  compare(plain: string, hash: string) {
    return bcrypt.compare(plain, hash);
  }
}

@Injectable()
export class JwtTokenService extends TokenService {
  constructor(private readonly jwt: JwtService) {
    super();
  }

  sign(payload: TokenPayload) {
    return this.jwt.signAsync({ ...payload });
  }

  verify(token: string) {
    return this.jwt.verifyAsync<TokenPayload>(token);
  }
}

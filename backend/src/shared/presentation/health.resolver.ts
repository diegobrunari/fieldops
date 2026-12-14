import { ServiceUnavailableException } from '@nestjs/common';
import { Field, ObjectType, Query, Resolver } from '@nestjs/graphql';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { Public } from '../../modules/identity/presentation/auth.decorators';

@ObjectType()
class Health {
  @Field() status!: string;
  @Field() database!: string;
  @Field() timestamp!: string;
}

@Resolver()
export class HealthResolver {
  constructor(@InjectDataSource() private readonly ds: DataSource) {}

  /** Liveness + readiness simples: a API está de pé e o banco responde. */
  @Public()
  @Query(() => Health)
  async health(): Promise<Health> {
    try {
      await this.ds.query('SELECT 1');
      return {
        status: 'ok',
        database: 'up',
        timestamp: new Date().toISOString(),
      };
    } catch {
      throw new ServiceUnavailableException('Banco de dados indisponível');
    }
  }
}

import { ParseUUIDPipe } from '@nestjs/common';
import {
  Args,
  Field,
  Float,
  ID,
  InputType,
  Int,
  Mutation,
  ObjectType,
  Query,
  Resolver,
} from '@nestjs/graphql';
import {
  IsArray,
  IsBoolean,
  IsEmail,
  IsInt,
  IsLatitude,
  IsLongitude,
  IsOptional,
  IsString,
  Length,
  Max,
  Min,
  MinLength,
} from 'class-validator';
import { Paginated } from '../../../shared/presentation/graphql';
import { UserRole } from '../../identity/domain/user.entity';
import {
  type AuthUser,
  CurrentUser,
  Roles,
} from '../../identity/presentation/auth.decorators';
import {
  CreateCollaboratorUseCase,
  ListCollaboratorsUseCase,
  ReportLocationUseCase,
  SetCollaboratorActiveUseCase,
  UpdateCollaboratorUseCase,
} from '../application/use-cases';

// ---------- Tipos de saída ----------

@ObjectType()
class LastLocation {
  @Field(() => Float) latitude!: number;
  @Field(() => Float) longitude!: number;
  @Field() at!: string;
}

@ObjectType('Collaborator')
export class CollaboratorType {
  @Field(() => ID) id!: string;
  @Field() name!: string;
  @Field() email!: string;
  @Field(() => String, { nullable: true }) phone!: string | null;
  @Field() jobTitle!: string;
  @Field(() => [String]) skills!: string[];
  @Field() active!: boolean;
  @Field(() => LastLocation, { nullable: true })
  lastLocation!: LastLocation | null;
}

@ObjectType()
class CollaboratorPage extends Paginated(CollaboratorType) {}

// ---------- Entradas ----------

@InputType()
class CollaboratorInput {
  @Field() @IsString() @Length(2, 120) name!: string;
  @Field() @IsEmail() email!: string;
  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  @Length(0, 30)
  phone?: string;
  @Field() @IsString() @Length(2, 80) jobTitle!: string;
  @Field(() => [String], { nullable: true })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  skills?: string[];
}

@InputType()
class CreateCollaboratorInput extends CollaboratorInput {
  @Field({
    nullable: true,
    description: 'Se informado, cria o login do técnico com esta senha',
  })
  @IsOptional()
  @IsString()
  @MinLength(8)
  accessPassword?: string;
}

@InputType()
class LocationInput {
  @Field(() => Float) @IsLatitude() latitude!: number;
  @Field(() => Float) @IsLongitude() longitude!: number;
}

@InputType()
class CollaboratorFilter {
  @Field(() => Int, { defaultValue: 1 }) @IsInt() @Min(1) page = 1;
  @Field(() => Int, { defaultValue: 20 })
  @IsInt()
  @Min(1)
  @Max(100)
  pageSize = 20;
  @Field({ nullable: true }) @IsOptional() @IsString() search?: string;
  @Field({ nullable: true }) @IsOptional() @IsBoolean() active?: boolean;
}

// ---------- Resolver ----------

@Resolver(() => CollaboratorType)
export class CollaboratorsResolver {
  constructor(
    private readonly createUc: CreateCollaboratorUseCase,
    private readonly updateUc: UpdateCollaboratorUseCase,
    private readonly listUc: ListCollaboratorsUseCase,
    private readonly setActiveUc: SetCollaboratorActiveUseCase,
    private readonly reportLocationUc: ReportLocationUseCase,
  ) {}

  @Roles(UserRole.ADMIN, UserRole.MANAGER)
  @Query(() => CollaboratorPage)
  collaborators(
    @Args('filter', { type: () => CollaboratorFilter, nullable: true })
    filter: CollaboratorFilter | null,
  ) {
    return this.listUc.execute(filter ?? new CollaboratorFilter());
  }

  /** Últimas posições conhecidas (mapa do painel). */
  @Roles(UserRole.ADMIN, UserRole.MANAGER)
  @Query(() => [CollaboratorType])
  collaboratorLocations() {
    return this.listUc.withLocation();
  }

  /** O técnico envia a própria posição. */
  @Roles(UserRole.TECHNICIAN)
  @Mutation(() => Boolean)
  async reportMyLocation(
    @CurrentUser() user: AuthUser,
    @Args('input') input: LocationInput,
  ) {
    await this.reportLocationUc.execute(
      user.collaboratorId,
      input.latitude,
      input.longitude,
    );
    return true;
  }

  @Roles(UserRole.ADMIN, UserRole.MANAGER)
  @Mutation(() => CollaboratorType)
  createCollaborator(@Args('input') input: CreateCollaboratorInput) {
    return this.createUc.execute(input);
  }

  @Roles(UserRole.ADMIN, UserRole.MANAGER)
  @Mutation(() => CollaboratorType)
  updateCollaborator(
    @Args('id', { type: () => ID }, ParseUUIDPipe) id: string,
    @Args('input') input: CollaboratorInput,
  ) {
    return this.updateUc.execute(id, input);
  }

  /** Inativar fica em deactivateCollaborator (módulo de OS), que cuida das OS pendentes. */
  @Roles(UserRole.ADMIN, UserRole.MANAGER)
  @Mutation(() => CollaboratorType)
  reactivateCollaborator(
    @Args('id', { type: () => ID }, ParseUUIDPipe) id: string,
  ) {
    return this.setActiveUc.execute(id, true);
  }
}

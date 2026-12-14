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
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsEmail,
  IsInt,
  IsLatitude,
  IsLongitude,
  IsOptional,
  IsString,
  Length,
  Matches,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
import { Paginated } from '../../../shared/presentation/graphql';
import { UserRole } from '../../identity/domain/user.entity';
import { Roles } from '../../identity/presentation/auth.decorators';
import {
  CreateCustomerUseCase,
  GetCustomerUseCase,
  ListCustomersUseCase,
  SetCustomerActiveUseCase,
  UpdateCustomerUseCase,
} from '../application/use-cases';

// ---------- Tipos de saída ----------

@ObjectType('Address')
class AddressType {
  @Field() street!: string;
  @Field() number!: string;
  @Field(() => String, { nullable: true }) complement!: string | null;
  @Field() district!: string;
  @Field() city!: string;
  @Field() state!: string;
  @Field() zipCode!: string;
  @Field(() => Float, { nullable: true }) latitude!: number | null;
  @Field(() => Float, { nullable: true }) longitude!: number | null;
}

@ObjectType('Customer')
class CustomerType {
  @Field(() => ID) id!: string;
  @Field() name!: string;
  @Field(() => String, { nullable: true }) document!: string | null;
  @Field(() => String, { nullable: true, description: 'CPF ou CNPJ' })
  documentType!: string | null;
  @Field(() => String, { nullable: true }) email!: string | null;
  @Field(() => String, { nullable: true }) phone!: string | null;
  @Field(() => AddressType) address!: AddressType;
  @Field(() => String, { nullable: true }) notes!: string | null;
  @Field() active!: boolean;
  @Field() createdAt!: string;
  @Field() updatedAt!: string;
}

@ObjectType()
class CustomerPage extends Paginated(CustomerType) {}

// ---------- Entradas (validadas pelo ValidationPipe global) ----------

@InputType()
class AddressInput {
  @Field() @IsString() @Length(2, 160) street!: string;
  @Field() @IsString() @Length(1, 20) number!: string;
  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  @Length(0, 80)
  complement?: string;
  @Field() @IsString() @Length(2, 80) district!: string;
  @Field() @IsString() @Length(2, 80) city!: string;
  @Field() @IsString() @Matches(/^[A-Za-z]{2}$/) state!: string;
  @Field() @IsString() @Matches(/^\d{5}-?\d{3}$/) zipCode!: string;
  @Field(() => Float, { nullable: true })
  @IsOptional()
  @IsLatitude()
  latitude?: number;
  @Field(() => Float, { nullable: true })
  @IsOptional()
  @IsLongitude()
  longitude?: number;
}

@InputType()
class CustomerInput {
  @Field() @IsString() @Length(2, 160) name!: string;
  @Field({ nullable: true, description: 'CPF ou CNPJ (com ou sem máscara)' })
  @IsOptional()
  @IsString()
  document?: string;
  @Field({ nullable: true }) @IsOptional() @IsEmail() email?: string;
  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  @Length(0, 30)
  phone?: string;
  @Field(() => AddressInput)
  @ValidateNested()
  @Type(() => AddressInput)
  address!: AddressInput;
  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  @Length(0, 2000)
  notes?: string;
}

@InputType()
class CustomerFilter {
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

@Roles(UserRole.ADMIN, UserRole.MANAGER)
@Resolver(() => CustomerType)
export class CustomersResolver {
  constructor(
    private readonly createUc: CreateCustomerUseCase,
    private readonly updateUc: UpdateCustomerUseCase,
    private readonly getUc: GetCustomerUseCase,
    private readonly listUc: ListCustomersUseCase,
    private readonly setActiveUc: SetCustomerActiveUseCase,
  ) {}

  @Query(() => CustomerPage)
  customers(
    @Args('filter', { type: () => CustomerFilter, nullable: true })
    filter: CustomerFilter | null,
  ) {
    const f = filter ?? new CustomerFilter();
    return this.listUc.execute({
      page: f.page,
      pageSize: f.pageSize,
      search: f.search,
      active: f.active,
    });
  }

  @Query(() => CustomerType)
  customer(@Args('id', { type: () => ID }, ParseUUIDPipe) id: string) {
    return this.getUc.execute(id);
  }

  @Mutation(() => CustomerType)
  createCustomer(@Args('input') input: CustomerInput) {
    return this.createUc.execute(input);
  }

  @Mutation(() => CustomerType)
  updateCustomer(
    @Args('id', { type: () => ID }, ParseUUIDPipe) id: string,
    @Args('input') input: CustomerInput,
  ) {
    return this.updateUc.execute(id, input);
  }

  @Mutation(() => CustomerType)
  setCustomerActive(
    @Args('id', { type: () => ID }, ParseUUIDPipe) id: string,
    @Args('active') active: boolean,
  ) {
    return this.setActiveUc.execute(id, active);
  }
}

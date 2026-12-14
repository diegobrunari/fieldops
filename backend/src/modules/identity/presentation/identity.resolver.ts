import {
  Args,
  Field,
  ID,
  InputType,
  Mutation,
  ObjectType,
  Query,
  registerEnumType,
  Resolver,
} from '@nestjs/graphql';
import { IsEmail, IsString, MinLength } from 'class-validator';
import { GetUserUseCase, LoginUseCase } from '../application/use-cases';
import { UserRole } from '../domain/user.entity';
import { type AuthUser, CurrentUser, Public } from './auth.decorators';

registerEnumType(UserRole, { name: 'UserRole' });

@ObjectType('User')
export class UserType {
  @Field(() => ID) id!: string;
  @Field() name!: string;
  @Field() email!: string;
  @Field(() => UserRole) role!: UserRole;
  @Field() active!: boolean;
  @Field(() => ID, { nullable: true }) collaboratorId!: string | null;
  @Field() createdAt!: string;
}

@ObjectType()
class AuthPayload {
  @Field() accessToken!: string;
  @Field(() => UserType) user!: UserType;
}

@InputType()
class LoginInput {
  @Field() @IsEmail() email!: string;
  @Field() @IsString() @MinLength(1) password!: string;
}

@Resolver()
export class IdentityResolver {
  constructor(
    private readonly loginUc: LoginUseCase,
    private readonly getUser: GetUserUseCase,
  ) {}

  @Public()
  @Mutation(() => AuthPayload)
  login(@Args('input') input: LoginInput) {
    return this.loginUc.execute(input.email, input.password);
  }

  @Query(() => UserType)
  me(@CurrentUser() user: AuthUser) {
    return this.getUser.execute(user.id);
  }
}

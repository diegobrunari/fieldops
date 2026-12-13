import { Body, Controller, Get, HttpCode, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiProperty, ApiTags } from '@nestjs/swagger';
import { IsEmail, IsString, MinLength } from 'class-validator';
import { GetUserUseCase, LoginUseCase } from '../application/use-cases';
import { type AuthUser, CurrentUser, Public } from './auth.decorators';

class LoginDto {
  @ApiProperty({ example: 'admin@fieldops.local' }) @IsEmail() email!: string;
  @ApiProperty({ example: 'Admin@123' })
  @IsString()
  @MinLength(1)
  password!: string;
}

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly login: LoginUseCase,
    private readonly getUser: GetUserUseCase,
  ) {}

  @Public()
  @Post('login')
  @HttpCode(200)
  signIn(@Body() dto: LoginDto) {
    return this.login.execute(dto.email, dto.password);
  }

  @ApiBearerAuth()
  @Get('me')
  me(@CurrentUser() user: AuthUser) {
    return this.getUser.execute(user.id);
  }
}

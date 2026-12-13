import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiProperty,
  ApiPropertyOptional,
  ApiTags,
} from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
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

class CollaboratorDto {
  @ApiProperty() @IsString() @Length(2, 120) name!: string;
  @ApiProperty() @IsEmail() email!: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Length(0, 30)
  phone?: string;
  @ApiProperty({ example: 'Eletricista' })
  @IsString()
  @Length(2, 80)
  jobTitle!: string;
  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  skills?: string[];
}

class CreateCollaboratorDto extends CollaboratorDto {
  @ApiPropertyOptional({
    description: 'Se informado, cria o login do técnico com esta senha',
  })
  @IsOptional()
  @IsString()
  @MinLength(8)
  accessPassword?: string;
}

class SetActiveDto {
  @ApiProperty() @IsBoolean() active!: boolean;
}

class LocationDto {
  @ApiProperty() @IsLatitude() latitude!: number;
  @ApiProperty() @IsLongitude() longitude!: number;
}

class ListQuery {
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) page = 1;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100) pageSize = 20;
  @IsOptional() @IsString() search?: string;
  @IsOptional()
  @Transform(({ value }) =>
    value === undefined || value === ''
      ? undefined
      : value === 'true' || value === true,
  )
  @IsBoolean()
  active?: boolean;
}

@ApiTags('collaborators')
@ApiBearerAuth()
@Controller('collaborators')
export class CollaboratorsController {
  constructor(
    private readonly createUc: CreateCollaboratorUseCase,
    private readonly updateUc: UpdateCollaboratorUseCase,
    private readonly listUc: ListCollaboratorsUseCase,
    private readonly setActiveUc: SetCollaboratorActiveUseCase,
    private readonly reportLocationUc: ReportLocationUseCase,
  ) {}

  @Roles(UserRole.ADMIN, UserRole.MANAGER)
  @Get()
  list(@Query() q: ListQuery) {
    return this.listUc.execute(q);
  }

  /** Últimas posições conhecidas (mapa do painel). */
  @Roles(UserRole.ADMIN, UserRole.MANAGER)
  @Get('locations')
  locations() {
    return this.listUc.withLocation();
  }

  /** O técnico envia a própria posição. */
  @Roles(UserRole.TECHNICIAN)
  @Post('me/location')
  @HttpCode(204)
  async reportLocation(
    @CurrentUser() user: AuthUser,
    @Body() dto: LocationDto,
  ) {
    await this.reportLocationUc.execute(
      user.collaboratorId,
      dto.latitude,
      dto.longitude,
    );
  }

  @Roles(UserRole.ADMIN, UserRole.MANAGER)
  @Post()
  create(@Body() dto: CreateCollaboratorDto) {
    return this.createUc.execute(dto);
  }

  @Roles(UserRole.ADMIN, UserRole.MANAGER)
  @Put(':id')
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: CollaboratorDto) {
    return this.updateUc.execute(id, dto);
  }

  @Roles(UserRole.ADMIN, UserRole.MANAGER)
  @Patch(':id/active')
  setActive(@Param('id', ParseUUIDPipe) id: string, @Body() dto: SetActiveDto) {
    return this.setActiveUc.execute(id, dto.active);
  }
}

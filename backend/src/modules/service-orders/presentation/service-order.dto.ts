import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsArray,
  IsDateString,
  IsEnum,
  IsInt,
  IsLatitude,
  IsLongitude,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Max,
  Min,
} from 'class-validator';
import {
  ServiceOrderPriority,
  ServiceOrderStatus,
} from '../domain/service-order-status';

export class CreateServiceOrderDto {
  @ApiProperty() @IsString() @Length(3, 160) title!: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Length(0, 4000)
  description?: string;
  @ApiProperty() @IsUUID() customerId!: string;
  @ApiProperty({ enum: ServiceOrderPriority })
  @IsEnum(ServiceOrderPriority)
  priority!: ServiceOrderPriority;
  @ApiProperty({ example: 60 })
  @Type(() => Number)
  @IsInt()
  @Min(5)
  @Max(24 * 60)
  estimatedMinutes!: number;
  @ApiPropertyOptional() @IsOptional() @IsUUID() collaboratorId?: string;
  @ApiPropertyOptional({ example: '2026-12-14T13:00:00.000Z' })
  @IsOptional()
  @IsDateString()
  scheduledFor?: string;
}

export class AssignDto {
  @ApiProperty() @IsUUID() collaboratorId!: string;
  @ApiProperty() @IsDateString() scheduledFor!: string;
}

export class LocationDto {
  @ApiPropertyOptional() @IsOptional() @IsLatitude() latitude?: number;
  @ApiPropertyOptional() @IsOptional() @IsLongitude() longitude?: number;
}

export class CompleteDto extends LocationDto {
  @ApiProperty() @IsString() @Length(3, 4000) notes!: string;
}

export class CancelDto {
  @ApiProperty() @IsString() @Length(3, 1000) reason!: string;
}

const toArray = ({ value }: { value: unknown }) =>
  value === undefined || value === ''
    ? undefined
    : Array.isArray(value)
      ? value
      : typeof value === 'string'
        ? value.split(',')
        : [value];

export class ServiceOrderListQuery {
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) page = 1;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100) pageSize = 20;
  @IsOptional() @IsString() search?: string;
  @ApiPropertyOptional({
    description: 'Lista separada por vírgula',
    enum: ServiceOrderStatus,
    isArray: true,
  })
  @IsOptional()
  @Transform(toArray)
  @IsArray()
  @IsEnum(ServiceOrderStatus, { each: true })
  status?: ServiceOrderStatus[];
  @IsOptional() @IsUUID() collaboratorId?: string;
  @IsOptional() @IsUUID() customerId?: string;
  @IsOptional() @IsDateString() from?: string;
  @IsOptional() @IsDateString() to?: string;
}

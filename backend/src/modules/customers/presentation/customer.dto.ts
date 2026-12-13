import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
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

export class AddressDto {
  @ApiProperty() @IsString() @Length(2, 160) street!: string;
  @ApiProperty() @IsString() @Length(1, 20) number!: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Length(0, 80)
  complement?: string;
  @ApiProperty() @IsString() @Length(2, 80) district!: string;
  @ApiProperty() @IsString() @Length(2, 80) city!: string;
  @ApiProperty({ example: 'SP' })
  @IsString()
  @Matches(/^[A-Za-z]{2}$/)
  state!: string;
  @ApiProperty({ example: '01310-100' })
  @IsString()
  @Matches(/^\d{5}-?\d{3}$/)
  zipCode!: string;
  @ApiPropertyOptional() @IsOptional() @IsLatitude() latitude?: number;
  @ApiPropertyOptional() @IsOptional() @IsLongitude() longitude?: number;
}

export class CustomerDto {
  @ApiProperty() @IsString() @Length(2, 160) name!: string;
  @ApiPropertyOptional({ description: 'CPF ou CNPJ (com ou sem máscara)' })
  @IsOptional()
  @IsString()
  document?: string;
  @ApiPropertyOptional() @IsOptional() @IsEmail() email?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Length(0, 30)
  phone?: string;
  @ApiProperty({ type: AddressDto })
  @ValidateNested()
  @Type(() => AddressDto)
  address!: AddressDto;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Length(0, 2000)
  notes?: string;
}

export class SetActiveDto {
  @ApiProperty() @IsBoolean() active!: boolean;
}

export class CustomerListQuery {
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

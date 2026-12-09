import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export class CrearPuntoAcopioDto {
  @ApiProperty({ maxLength: 120 })
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  nombre!: string;

  @ApiPropertyOptional({
    nullable: true,
    maxLength: 65535,
    description: 'Descripción opcional del punto de acopio.',
    example: 'Recibimos plástico limpio de lunes a viernes.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(65535)
  descripcion?: string | null;

  @ApiProperty({ maxLength: 100 })
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  barrio!: string;

  @ApiProperty({ maxLength: 255 })
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  direccionReferencia!: string;

  @ApiProperty({ maxLength: 100 })
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  tipoMaterial!: string;

  @ApiProperty({
    minimum: 1,
    maximum: 99999999.99,
    multipleOf: 0.01,
    description: 'Admite hasta dos decimales.',
  })
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(1)
  @Max(99999999.99)
  capacidadMaximaKg!: number;
}

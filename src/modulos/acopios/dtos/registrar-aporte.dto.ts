import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsNumber,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export class RegistrarAporteDto {
  @ApiProperty({
    minimum: 0.1,
    maximum: 99999999.99,
    multipleOf: 0.01,
    description: 'Admite hasta dos decimales.',
  })
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.1)
  @Max(99999999.99)
  cantidadKg!: number;

  @ApiProperty({ minLength: 3, maxLength: 65535 })
  @IsString()
  @MinLength(3)
  @MaxLength(65535)
  descripcion!: string;
}

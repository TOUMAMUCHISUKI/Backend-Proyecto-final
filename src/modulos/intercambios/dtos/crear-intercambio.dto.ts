import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsString, MaxLength, MinLength } from 'class-validator';

export class CrearIntercambioDto {
  @ApiProperty({ example: 1 })
  @Type(() => Number)
  @IsInt()
  articuloId!: number;

  @ApiProperty({ minLength: 5, maxLength: 400 })
  @IsString()
  @MinLength(5)
  @MaxLength(400)
  mensajeInicial!: string;
}

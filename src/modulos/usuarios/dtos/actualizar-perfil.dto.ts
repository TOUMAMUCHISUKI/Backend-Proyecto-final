import { ApiProperty } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';

export class ActualizarPerfilDto {
  @ApiProperty({ example: 'Milton Hernandez', maxLength: 120 })
  @IsString()
  @MaxLength(120)
  nombreCompleto!: string;

  @ApiProperty({ example: 'Mocoa Centro', maxLength: 100 })
  @IsString()
  @MaxLength(100)
  barrio!: string;

  @ApiProperty({ example: '3001234567', maxLength: 30, required: false })
  @IsOptional()
  @IsString()
  @MaxLength(30)
  telefono?: string | null;

  @ApiProperty({ example: 'Intercambio productos y conozco a mis vecinos.', required: false })
  @IsOptional()
  @IsString()
  biografia?: string | null;
}

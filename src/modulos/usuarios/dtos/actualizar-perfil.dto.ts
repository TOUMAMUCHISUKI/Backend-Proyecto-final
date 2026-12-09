import { ApiProperty } from '@nestjs/swagger';
import { IsOptional, IsString, Matches, MaxLength } from 'class-validator';

export class ActualizarPerfilDto {
  @ApiProperty({ example: 'Milton Hernandez', maxLength: 120 })
  @IsString()
  @MaxLength(120)
  nombreCompleto!: string;

  @ApiProperty({ example: 'Mocoa Centro', maxLength: 100 })
  @IsString()
  @MaxLength(100)
  barrio!: string;

  @ApiProperty({
    example: '3001234567',
    minLength: 10,
    maxLength: 10,
    pattern: '^[0-9]{10}$',
    description: 'Diez dígitos, sin espacios ni indicativo +57.',
    required: false,
  })
  @IsOptional()
  @IsString()
  @Matches(/^[0-9]{10}$/, {
    message: 'telefono debe contener exactamente 10 dígitos.',
  })
  telefono?: string | null;

  @ApiProperty({ example: 'Intercambio productos y conozco a mis vecinos.', required: false })
  @IsOptional()
  @IsString()
  biografia?: string | null;
}

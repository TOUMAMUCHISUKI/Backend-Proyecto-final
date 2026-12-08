import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEmail, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class RegistroDto {
  @ApiProperty({ example: 'vecino@ecotrueque.co' })
  @IsEmail()
  @MaxLength(254)
  correo!: string;

  @ApiProperty({ example: 'ClaveSegura123', minLength: 8 })
  @IsString()
  @MinLength(8)
  @MaxLength(255)
  contrasena!: string;

  @ApiProperty({ example: 'Milton Hernandez' })
  @IsString()
  @MaxLength(120)
  nombreCompleto!: string;

  @ApiProperty({ example: 'Mocoa Centro' })
  @IsString()
  @MaxLength(100)
  barrio!: string;

  @ApiPropertyOptional({ example: '3001234567' })
  @IsOptional()
  @IsString()
  @MaxLength(30)
  telefono?: string;
}

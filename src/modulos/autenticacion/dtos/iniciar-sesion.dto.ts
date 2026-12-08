import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsString } from 'class-validator';

export class IniciarSesionDto {
  @ApiProperty({ example: 'vecino@ecotrueque.co' })
  @IsEmail()
  correo!: string;

  @ApiProperty({ example: 'ClaveSegura123' })
  @IsString()
  contrasena!: string;
}

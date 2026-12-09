import { ApiProperty } from '@nestjs/swagger';
import { IsEnum } from 'class-validator';
import { RolUsuario } from '../../../comun/enumeraciones/rol-usuario.enum';

export class CambiarRolDto {
  @ApiProperty({ enum: RolUsuario })
  @IsEnum(RolUsuario)
  rol!: RolUsuario;
}

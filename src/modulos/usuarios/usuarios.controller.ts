import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  ParseIntPipe,
  Put,
  Request,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Roles } from '../../comun/decoradores/roles.decorador';
import { RolUsuario } from '../../comun/enumeraciones/rol-usuario.enum';
import { GuardiaJwt } from '../../comun/guardias/guardia-jwt.guard';
import { GuardiaRoles } from '../../comun/guardias/guardia-roles.guard';
import { ActualizarPerfilDto } from './dtos/actualizar-perfil.dto';
import { CambiarRolDto } from './dtos/cambiar-rol.dto';
import { UsuariosService } from './usuarios.service';

interface SolicitudAutenticada {
  user: { id: number };
}

@ApiTags('Usuarios')
@ApiBearerAuth()
@Controller('usuarios')
export class UsuariosController {
  constructor(private readonly usuariosService: UsuariosService) {}

  @Get('mi-perfil')
  @UseGuards(GuardiaJwt)
  obtenerMiPerfil(@Request() solicitud: SolicitudAutenticada) {
    return this.usuariosService.obtenerPerfil(solicitud.user.id);
  }

  @Put('mi-perfil')
  @UseGuards(GuardiaJwt)
  actualizarMiPerfil(
    @Request() solicitud: SolicitudAutenticada,
    @Body() dto: ActualizarPerfilDto,
  ) {
    return this.usuariosService.actualizarPerfil(solicitud.user.id, dto);
  }

  @Patch(':id/rol')
  @UseGuards(GuardiaJwt, GuardiaRoles)
  @Roles(RolUsuario.ADMINISTRADOR)
  cambiarRol(@Param('id', ParseIntPipe) id: number, @Body() dto: CambiarRolDto) {
    return this.usuariosService.cambiarRol(id, dto.rol);
  }
}

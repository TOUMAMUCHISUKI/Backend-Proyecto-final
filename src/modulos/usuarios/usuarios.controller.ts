import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  ParseIntPipe,
  Request,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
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
  @ApiOperation({ summary: 'Consultar mi perfil y reputación' })
  @ApiOkResponse({ description: 'Perfil del usuario autenticado.' })
  obtenerMiPerfil(@Request() solicitud: SolicitudAutenticada) {
    return this.usuariosService.obtenerPerfil(solicitud.user.id);
  }

  @Patch('mi-perfil')
  @UseGuards(GuardiaJwt)
  @ApiOperation({
    summary: 'Actualizar mi perfil',
    description:
      'Actualiza el perfil del usuario autenticado. Envía nombreCompleto y barrio; telefono y biografia son opcionales. Si envías telefono, debe contener exactamente 10 dígitos nacionales, sin espacios ni +57.',
  })
  @ApiOkResponse({ description: 'Perfil actualizado.' })
  actualizarMiPerfil(
    @Request() solicitud: SolicitudAutenticada,
    @Body() dto: ActualizarPerfilDto,
  ) {
    return this.usuariosService.actualizarPerfil(solicitud.user.id, dto);
  }

  @Patch(':id/rol')
  @UseGuards(GuardiaJwt, GuardiaRoles)
  @Roles(RolUsuario.ADMINISTRADOR)
  @ApiOperation({
    summary: 'Asignar un rol a un usuario',
    description:
      'Requiere JWT de un administrador. En el cuerpo selecciona administrador, usuario o gestor_acopio. El registro público siempre crea usuarios; no existe autoasignación ni solicitud de ascenso. gestor_acopio permite crear puntos y modificar solo los puntos cuyo gestor_id corresponde a ese usuario. El JWT conserva el rol que tenía al emitirse: el usuario debe iniciar sesión nuevamente para recibir el cambio; los tokens anteriores mantienen sus permisos hasta expirar.',
  })
  @ApiOkResponse({
    description:
      'Rol actualizado en la base de datos. Para usarlo, el usuario debe iniciar sesión de nuevo.',
  })
  @ApiUnauthorizedResponse({ description: 'JWT ausente, inválido o expirado.' })
  @ApiForbiddenResponse({ description: 'El usuario autenticado no es administrador.' })
  cambiarRol(@Param('id', ParseIntPipe) id: number, @Body() dto: CambiarRolDto) {
    return this.usuariosService.cambiarRol(id, dto.rol);
  }
}

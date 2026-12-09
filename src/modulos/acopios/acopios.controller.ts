import {
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Request,
  UseGuards,
  Body,
  Query,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import { GuardiaJwt } from '../../comun/guardias/guardia-jwt.guard';
import { GuardiaRoles } from '../../comun/guardias/guardia-roles.guard';
import { Roles } from '../../comun/decoradores/roles.decorador';
import { RolUsuario } from '../../comun/enumeraciones/rol-usuario.enum';
import { Usuario } from '../usuarios/entidades/usuario.entity';
import { AcopiosService } from './acopios.service';
import { ActualizarPuntoAcopioDto } from './dtos/actualizar-punto-acopio.dto';
import { CrearPuntoAcopioDto } from './dtos/crear-punto-acopio.dto';
import { FiltrarPuntosAcopioDto } from './dtos/filtrar-puntos-acopio.dto';
import { RegistrarAporteDto } from './dtos/registrar-aporte.dto';

interface SolicitudAutenticada {
  user: Pick<Usuario, 'id' | 'rol'>;
}

@ApiTags('Acopios')
@Controller('acopios')
export class AcopiosController {
  constructor(private readonly acopios: AcopiosService) {}

  @Get('puntos')
  @ApiOperation({ summary: 'Lista puntos de acopio con filtros y paginación' })
  @ApiQuery({ name: 'pagina', required: false, type: Number })
  @ApiQuery({ name: 'limite', required: false, type: Number })
  @ApiQuery({ name: 'barrio', required: false, type: String })
  @ApiQuery({ name: 'activo', required: false, type: Boolean })
  @ApiOkResponse({ description: 'Puntos de acopio existentes.' })
  listarPuntos(@Query() filtros: FiltrarPuntosAcopioDto) {
    return this.acopios.listarPuntos(filtros);
  }

  @Post('puntos')
  @UseGuards(GuardiaJwt, GuardiaRoles)
  @Roles(RolUsuario.ADMINISTRADOR, RolUsuario.GESTOR_ACOPIO)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Crea un punto de acopio',
  })
  @ApiCreatedResponse({ description: 'Punto de acopio creado.' })
  crearPunto(
    @Request() solicitud: SolicitudAutenticada,
    @Body() dto: CrearPuntoAcopioDto,
  ) {
    return this.acopios.crearPunto(solicitud.user.id, dto);
  }

  @Patch('puntos/:id')
  @UseGuards(GuardiaJwt, GuardiaRoles)
  @Roles(RolUsuario.ADMINISTRADOR, RolUsuario.GESTOR_ACOPIO)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Actualiza un punto de acopio',
    description:
      'Los gestores solo pueden actualizar los puntos que tienen asignados.',
  })
  @ApiOkResponse({ description: 'Punto de acopio actualizado.' })
  actualizarPunto(
    @Param('id', ParseIntPipe) id: number,
    @Request() solicitud: SolicitudAutenticada,
    @Body() dto: ActualizarPuntoAcopioDto,
  ) {
    return this.acopios.actualizarPunto(id, solicitud.user, dto);
  }

  @Post('puntos/:id/aportes')
  @UseGuards(GuardiaJwt)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Registra un aporte de un usuario autenticado' })
  @ApiCreatedResponse({
    description:
      'Aporte registrado; comprobanteEnviado indica el resultado del correo.',
  })
  registrarAporte(
    @Param('id', ParseIntPipe) id: number,
    @Request() solicitud: SolicitudAutenticada,
    @Body() dto: RegistrarAporteDto,
  ) {
    return this.acopios.registrarAporte(id, solicitud.user.id, dto);
  }
}

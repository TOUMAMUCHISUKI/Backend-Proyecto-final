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
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiQuery,
  ApiTags,
  ApiUnauthorizedResponse,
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
  @ApiOperation({
    summary: 'Lista puntos de acopio con filtros y paginación',
    description:
      'Ruta pública. Usa barrio y activo para filtrar. capacidadMaximaKg, kilogramosAcumulados y porcentajeOcupacion serán null en puntos históricos cuyos datos requieren revisión.',
  })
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
    description:
      'Requiere JWT de administrador o gestor_acopio. El creador queda asignado automáticamente como gestor del punto; no se puede escoger otro gestor en esta operación. La capacidad debe ser al menos 1 kg y admite hasta dos decimales.',
  })
  @ApiCreatedResponse({ description: 'Punto de acopio creado.' })
  @ApiUnauthorizedResponse({ description: 'JWT ausente, inválido o expirado.' })
  @ApiForbiddenResponse({
    description: 'El usuario no tiene rol administrador ni gestor_acopio.',
  })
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
      'Requiere JWT de administrador o gestor_acopio. Un administrador puede actualizar cualquier punto; un gestor solo el punto que creó y tiene asignado. Envía únicamente los campos a modificar. La nueva capacidad no puede ser menor al acumulado. Los puntos históricos sin acumulado requieren revisión manual antes de cambiar capacidad.',
  })
  @ApiOkResponse({ description: 'Punto de acopio actualizado.' })
  @ApiUnauthorizedResponse({ description: 'JWT ausente, inválido o expirado.' })
  @ApiForbiddenResponse({
    description: 'El gestor no es propietario del punto o el rol no está autorizado.',
  })
  @ApiConflictResponse({
    description: 'Capacidad menor al acumulado o datos históricos pendientes de revisión.',
  })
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
  @ApiOperation({
    summary: 'Registra un aporte de un usuario autenticado',
    description:
      'Requiere cualquier JWT válido; no exige rol gestor. El punto debe estar activo, tener capacidad y acumulado conocidos y disponer de espacio. cantidadKg debe ser al menos 0.10 y admite dos decimales. Si comprobanteEnviado es false, el aporte sí quedó registrado: no repitas el POST.',
  })
  @ApiCreatedResponse({
    description:
      'Aporte registrado. comprobanteEnviado indica el resultado del correo; false no revierte el aporte.',
  })
  @ApiUnauthorizedResponse({ description: 'JWT ausente, inválido o expirado.' })
  @ApiConflictResponse({
    description: 'Jornada cerrada, punto histórico incompleto o capacidad excedida.',
  })
  registrarAporte(
    @Param('id', ParseIntPipe) id: number,
    @Request() solicitud: SolicitudAutenticada,
    @Body() dto: RegistrarAporteDto,
  ) {
    return this.acopios.registrarAporte(id, solicitud.user.id, dto);
  }
}

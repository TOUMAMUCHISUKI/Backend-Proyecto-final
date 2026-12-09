import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  Request,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { GuardiaJwt } from '../../comun/guardias/guardia-jwt.guard';
import { Usuario } from '../usuarios/entidades/usuario.entity';
import { CrearIntercambioDto } from './dtos/crear-intercambio.dto';
import { FiltrarIntercambiosDto } from './dtos/filtrar-intercambios.dto';
import { IntercambiosService } from './intercambios.service';

@ApiTags('Intercambios')
@ApiBearerAuth()
@Controller('intercambios')
@UseGuards(GuardiaJwt)
export class IntercambiosController {
  constructor(private readonly servicio: IntercambiosService) {}

  @Post()
  @ApiOperation({
    summary: 'Solicitar un intercambio',
    description:
      'Requiere JWT. Usa el ID de un artículo disponible de otro usuario; no puedes solicitar tu propio artículo ni duplicar una solicitud pendiente para el mismo artículo.',
  })
  @ApiCreatedResponse({ description: 'Solicitud de intercambio creada.' })
  solicitar(
    @Request() solicitud: { user: Usuario },
    @Body() dto: CrearIntercambioDto,
  ) {
    return this.servicio.solicitar(solicitud.user.id, dto);
  }

  @Get('mios')
  @ApiOperation({
    summary: 'Listar mis intercambios',
    description:
      'Requiere JWT. Filtra opcionalmente por estado y por tipo ENVIADAS, RECIBIDAS o TODAS.',
  })
  @ApiOkResponse({ description: 'Intercambios en los que participa el usuario.' })
  listar(
    @Request() solicitud: { user: Usuario },
    @Query() filtros: FiltrarIntercambiosDto,
  ) {
    return this.servicio.listarMios(solicitud.user.id, filtros);
  }

  @Patch(':id/aceptar')
  @ApiOperation({
    summary: 'Aceptar una solicitud de intercambio',
    description:
      'Solo el propietario del artículo puede aceptar una solicitud pendiente. El artículo pasa a reservado y las demás solicitudes pendientes para ese artículo se rechazan.',
  })
  @ApiOkResponse({ description: 'Intercambio aceptado.' })
  aceptar(
    @Param('id', ParseIntPipe) id: number,
    @Request() solicitud: { user: Usuario },
  ) {
    return this.servicio.aceptar(id, solicitud.user.id);
  }

  @Patch(':id/completar')
  @ApiOperation({
    summary: 'Marcar un intercambio como completado',
    description:
      'Solo el propietario del artículo puede completar un intercambio aceptado. El artículo pasa a intercambiado y se actualizan las métricas de reputación de ambos participantes.',
  })
  @ApiOkResponse({ description: 'Intercambio completado.' })
  completar(
    @Param('id', ParseIntPipe) id: number,
    @Request() solicitud: { user: Usuario },
  ) {
    return this.servicio.completar(id, solicitud.user.id);
  }

  @Patch(':id/cancelar')
  @ApiOperation({
    summary: 'Cancelar un intercambio',
    description:
      'Cualquiera de los dos participantes puede cancelar. Un intercambio completado no se puede cancelar; si estaba aceptado, el artículo vuelve a disponible.',
  })
  @ApiOkResponse({ description: 'Intercambio cancelado.' })
  cancelar(
    @Param('id', ParseIntPipe) id: number,
    @Request() solicitud: { user: Usuario },
  ) {
    return this.servicio.cancelar(id, solicitud.user.id);
  }

  @Get(':id/mensajes')
  @ApiOperation({
    summary: 'Consultar mensajes de un intercambio',
    description:
      'Requiere JWT de uno de los participantes del intercambio. Los mensajes también se pueden enviar en tiempo real desde la consola WebSocket.',
  })
  @ApiOkResponse({ description: 'Mensajes visibles para un participante.' })
  mensajes(
    @Param('id', ParseIntPipe) id: number,
    @Request() solicitud: { user: Usuario },
  ) {
    return this.servicio.obtenerMensajes(id, solicitud.user.id);
  }
}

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
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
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
  solicitar(
    @Request() solicitud: { user: Usuario },
    @Body() dto: CrearIntercambioDto,
  ) {
    return this.servicio.solicitar(solicitud.user.id, dto);
  }

  @Get('mios')
  listar(
    @Request() solicitud: { user: Usuario },
    @Query() filtros: FiltrarIntercambiosDto,
  ) {
    return this.servicio.listarMios(solicitud.user.id, filtros);
  }

  @Patch(':id/aceptar')
  aceptar(
    @Param('id', ParseIntPipe) id: number,
    @Request() solicitud: { user: Usuario },
  ) {
    return this.servicio.aceptar(id, solicitud.user.id);
  }

  @Patch(':id/completar')
  completar(
    @Param('id', ParseIntPipe) id: number,
    @Request() solicitud: { user: Usuario },
  ) {
    return this.servicio.completar(id, solicitud.user.id);
  }

  @Patch(':id/cancelar')
  cancelar(
    @Param('id', ParseIntPipe) id: number,
    @Request() solicitud: { user: Usuario },
  ) {
    return this.servicio.cancelar(id, solicitud.user.id);
  }

  @Get(':id/mensajes')
  mensajes(
    @Param('id', ParseIntPipe) id: number,
    @Request() solicitud: { user: Usuario },
  ) {
    return this.servicio.obtenerMensajes(id, solicitud.user.id);
  }
}

import {
  Controller,
  Get,
  Post,
  Request,
  Body,
  HttpCode,
  HttpStatus,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import {
  ApiBearerAuth,
  ApiBody,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { GuardiaJwt } from '../../comun/guardias/guardia-jwt.guard';
import { GuardiaLocal } from '../../comun/guardias/guardia-local.guard';
import { AutenticacionService } from './autenticacion.service';
import { RegistroDto } from './dtos/registro.dto';
import { IniciarSesionDto } from './dtos/iniciar-sesion.dto';
import { Usuario } from '../usuarios/entidades/usuario.entity';

@ApiTags('Autenticación')
@Controller('autenticacion')
export class AutenticacionController {
  constructor(private readonly autenticacionService: AutenticacionService) {}

  @Post('registro')
  @ApiOperation({
    summary: 'Registrar un vecino',
    description: 'Crea el usuario y su perfil 1:1, genera el token JWT y envía la bienvenida.',
  })
  @ApiCreatedResponse({ description: 'Usuario registrado correctamente.' })
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @HttpCode(HttpStatus.CREATED)
  registrar(@Body() dto: RegistroDto) {
    return this.autenticacionService.registrar(dto);
  }

  @Post('iniciar-sesion')
  @ApiOperation({
    summary: 'Iniciar sesión',
    description: 'Valida correo y contraseña y devuelve el token de acceso.',
  })
  @ApiBody({ type: IniciarSesionDto })
  @ApiOkResponse({ description: 'Sesión iniciada correctamente.' })
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @UseGuards(GuardiaLocal)
  @HttpCode(HttpStatus.OK)
  iniciarSesion(
    @Body() _dto: IniciarSesionDto,
    @Request() solicitud: { user: Usuario },
  ) {
    return this.autenticacionService.iniciarSesion(solicitud.user);
  }

  @Get('perfil-actual')
  @UseGuards(GuardiaJwt)
  @ApiBearerAuth()
  perfilActual(@Request() solicitud: { user: Usuario }) {
    return solicitud.user;
  }
}

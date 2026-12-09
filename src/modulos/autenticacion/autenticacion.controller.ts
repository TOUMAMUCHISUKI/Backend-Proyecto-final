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
    description:
      'Crea el usuario con rol usuario y su perfil 1:1, y devuelve un JWT. El teléfono, si se envía, debe tener exactamente 10 dígitos nacionales, sin espacios ni +57. El registro no permite elegir ni solicitar el rol gestor_acopio; solo un administrador puede asignarlo desde Usuarios > Asignar un rol.',
  })
  @ApiCreatedResponse({
    description:
      'Usuario creado con rol usuario. La respuesta incluye usuario y tokenAcceso.',
  })
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @HttpCode(HttpStatus.CREATED)
  registrar(@Body() dto: RegistroDto) {
    return this.autenticacionService.registrar(dto);
  }

  @Post('iniciar-sesion')
  @ApiOperation({
    summary: 'Iniciar sesión',
    description:
      'Valida correo y contraseña y devuelve un JWT con el rol actual del usuario. Después de un cambio de rol, vuelve a iniciar sesión para obtener un token actualizado.',
  })
  @ApiBody({ type: IniciarSesionDto })
  @ApiOkResponse({
    description: 'Sesión iniciada. La respuesta incluye tokenAcceso y usuario.',
  })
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
  @ApiOperation({ summary: 'Consultar el perfil del usuario autenticado' })
  @ApiOkResponse({ description: 'Datos del usuario autenticado.' })
  perfilActual(@Request() solicitud: { user: Usuario }) {
    return solicitud.user;
  }
}

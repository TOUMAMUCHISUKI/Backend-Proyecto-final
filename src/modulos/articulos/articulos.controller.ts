import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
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
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { GuardiaJwt } from '../../comun/guardias/guardia-jwt.guard';
import { GuardiaRoles } from '../../comun/guardias/guardia-roles.guard';
import { Roles } from '../../comun/decoradores/roles.decorador';
import { RolUsuario } from '../../comun/enumeraciones/rol-usuario.enum';
import { ArticulosService } from './articulos.service';
import { CrearArticuloDto } from './dtos/crear-articulo.dto';
import { ActualizarArticuloDto } from './dtos/actualizar-articulo.dto';
import { FiltrarArticulosDto } from './dtos/filtrar-articulos.dto';
import { Usuario } from '../usuarios/entidades/usuario.entity';
import { CrearEtiquetaDto } from './dtos/crear-etiqueta.dto';

@ApiTags('Artículos')
@Controller('articulos')
export class ArticulosController {
  constructor(private readonly articulosService: ArticulosService) {}

  @Get()
  @ApiOperation({ summary: 'Listar artículos con filtros y paginación' })
  @ApiOkResponse({ description: 'Listado paginado de artículos.' })
  listar(@Query() filtros: FiltrarArticulosDto) {
    return this.articulosService.listarPaginado(filtros);
  }

  @Get('etiquetas/catalogo')
  @ApiOperation({
    summary: 'Consultar etiquetas disponibles',
    description: 'Devuelve nombre y slug de todas las etiquetas disponibles para crear o actualizar artículos.',
  })
  @ApiOkResponse({ description: 'Catálogo completo de etiquetas.' })
  etiquetas() {
    return this.articulosService.listarEtiquetas();
  }

  @Post('etiquetas')
  @UseGuards(GuardiaJwt, GuardiaRoles)
  @Roles(RolUsuario.ADMINISTRADOR)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Crear una etiqueta',
    description: 'Solo disponible para administradores.',
  })
  @ApiCreatedResponse({ description: 'Etiqueta creada correctamente.' })
  crearEtiqueta(@Body() dto: CrearEtiquetaDto) {
    return this.articulosService.crearEtiqueta(dto);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Consultar un artículo por ID' })
  @ApiOkResponse({ description: 'Artículo encontrado.' })
  obtener(@Param('id', ParseIntPipe) id: number) {
    return this.articulosService.obtenerPorId(id);
  }

  @Post()
  @UseGuards(GuardiaJwt)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Crear un artículo' })
  @ApiCreatedResponse({ description: 'Artículo creado por el usuario autenticado.' })
  crear(@Request() solicitud: { user: Usuario }, @Body() dto: CrearArticuloDto) {
    return this.articulosService.crear(solicitud.user.id, dto);
  }

  @Patch(':id')
  @UseGuards(GuardiaJwt)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Actualizar un artículo propio' })
  @ApiOkResponse({ description: 'Artículo actualizado.' })
  actualizar(
    @Param('id', ParseIntPipe) id: number,
    @Request() solicitud: { user: Usuario },
    @Body() dto: ActualizarArticuloDto,
  ) {
    return this.articulosService.actualizar(id, solicitud.user, dto);
  }

  @Delete(':id')
  @UseGuards(GuardiaJwt)
  @ApiBearerAuth()
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Eliminar un artículo propio' })
  @ApiNoContentResponse({ description: 'Artículo eliminado sin contenido.' })
  eliminar(@Param('id', ParseIntPipe) id: number, @Request() solicitud: { user: Usuario }) {
    return this.articulosService.eliminar(id, solicitud.user);
  }
}

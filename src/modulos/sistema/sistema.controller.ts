import { Controller, Get } from '@nestjs/common';
import {
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { SistemaService } from './sistema.service';

@ApiTags('Sistema')
@Controller('sistema')
export class SistemaController {
  constructor(private readonly sistema: SistemaService) {}

  @Get('salud')
  @ApiOperation({ summary: 'Consulta la salud del servidor y la base de datos' })
  @ApiOkResponse({ description: 'Métricas reales del proceso y estado de MySQL.' })
  obtenerSalud() {
    return this.sistema.obtenerSalud();
  }

  @Get('estadisticas-mocoa')
  @ApiOperation({ summary: 'Consulta estadísticas agregadas de Mocoa' })
  @ApiOkResponse({ description: 'Resumen y ranking por barrio.' })
  obtenerEstadisticasMocoa() {
    return this.sistema.obtenerEstadisticasMocoa();
  }

  @Get('catalogo-tiempo-real')
  @ApiOperation({
    summary: 'Consultar el contrato del sistema de tiempo real',
    description:
      'Describe el namespace Socket.IO implementado, autenticación, salas, eventos y la URL de la consola de prueba.',
  })
  @ApiOkResponse({ description: 'Contrato documentado del gateway WebSocket implementado.' })
  obtenerCatalogoTiempoReal() {
    return this.sistema.obtenerCatalogoTiempoReal();
  }
}

import { Controller, Get } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { esEntornoPruebaEscrituraSeguro } from './seguridad-pruebas.util';

@ApiTags('Tiempo real')
@Controller('tiempo-real')
export class TiempoRealController {
  constructor(private readonly configuracion: ConfigService) {}

  @Get('seguridad-pruebas-escritura')
  @ApiOperation({
    summary: 'Verificar el aislamiento de escritura para la prueba WebSocket',
  })
  @ApiOkResponse({ description: 'Indica si el entorno permite la prueba aislada.' })
  verificarSeguridadPruebasEscritura() {
    return {
      escrituraSegura: esEntornoPruebaEscrituraSeguro(this.configuracion),
    };
  }
}

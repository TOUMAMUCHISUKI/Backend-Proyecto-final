import { Controller, Get } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { esEntornoPruebaEscrituraSeguro } from './seguridad-pruebas.util';

@Controller('tiempo-real')
export class TiempoRealController {
  constructor(private readonly configuracion: ConfigService) {}

  @Get('seguridad-pruebas-escritura')
  verificarSeguridadPruebasEscritura() {
    return {
      escrituraSegura: esEntornoPruebaEscrituraSeguro(this.configuracion),
    };
  }
}

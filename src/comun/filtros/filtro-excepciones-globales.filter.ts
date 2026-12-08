import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Request, Response } from 'express';

interface RespuestaError {
  estado: number;
  fecha: string;
  ruta: string;
  mensaje: string | string[];
}

@Catch()
export class FiltroExcepcionesGlobales implements ExceptionFilter {
  private readonly logger = new Logger(FiltroExcepcionesGlobales.name);

  catch(excepcion: unknown, host: ArgumentsHost): void {
    const contexto = host.switchToHttp();
    const solicitud = contexto.getRequest<Request>();
    const respuesta = contexto.getResponse<Response>();
    const esHttp = excepcion instanceof HttpException;
    const estado = esHttp
      ? excepcion.getStatus()
      : HttpStatus.INTERNAL_SERVER_ERROR;
    const detalle = esHttp ? excepcion.getResponse() : undefined;
    if (!esHttp || estado >= HttpStatus.INTERNAL_SERVER_ERROR) {
      this.logger.error(
        'Excepción no controlada durante la solicitud.',
        excepcion instanceof Error ? excepcion.stack : undefined,
      );
    }
    const mensaje =
      estado >= HttpStatus.INTERNAL_SERVER_ERROR
        ? 'Error interno del servidor'
        : typeof detalle === 'string'
        ? detalle
        : detalle &&
            typeof detalle === 'object' &&
            'message' in detalle &&
            (typeof detalle.message === 'string' ||
              Array.isArray(detalle.message))
          ? detalle.message
          : esHttp
            ? excepcion.message
            : 'Error interno del servidor';

    const cuerpo: RespuestaError = {
      estado,
      fecha: new Date().toISOString(),
      ruta: solicitud.url,
      mensaje,
    };

    respuesta.status(estado).json(cuerpo);
  }
}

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
  exito: false;
  codigoEstado: number;
  codigoError: string;
  mensaje: string | string[];
  ruta: string;
  marcaTiempo: string;
}

@Catch()
export class FiltroExcepcionesHttp implements ExceptionFilter {
  private readonly logger = new Logger(FiltroExcepcionesHttp.name);

  catch(excepcion: unknown, host: ArgumentsHost): void {
    const contexto = host.switchToHttp();
    const solicitud = contexto.getRequest<Request>();
    const respuesta = contexto.getResponse<Response>();
    const esHttp = excepcion instanceof HttpException;
    const codigoEstado = esHttp
      ? excepcion.getStatus()
      : HttpStatus.INTERNAL_SERVER_ERROR;
    const respuestaExcepcion = esHttp ? excepcion.getResponse() : undefined;
    const detalle =
      respuestaExcepcion && typeof respuestaExcepcion === 'object'
        ? respuestaExcepcion
        : undefined;
    const codigoError =
      detalle && 'error' in detalle && typeof detalle.error === 'string'
        ? detalle.error
        : HttpStatus[codigoEstado] || 'INTERNAL_SERVER_ERROR';
    const mensajeDetalle =
      detalle && 'message' in detalle ? detalle.message : undefined;
    const mensaje =
      codigoEstado >= HttpStatus.INTERNAL_SERVER_ERROR
        ? 'Error interno del servidor'
        : typeof respuestaExcepcion === 'string'
          ? respuestaExcepcion
          : typeof mensajeDetalle === 'string'
            ? mensajeDetalle
            : Array.isArray(mensajeDetalle) &&
                mensajeDetalle.every(
                  (elemento): elemento is string =>
                    typeof elemento === 'string',
                )
              ? mensajeDetalle
            : excepcion instanceof Error
              ? excepcion.message
              : 'Error en la solicitud';

    const registro = `${solicitud.method} ${solicitud.originalUrl} ${codigoEstado} ${codigoError}`;
    if (codigoEstado >= HttpStatus.INTERNAL_SERVER_ERROR) {
      this.logger.error(
        registro,
        excepcion instanceof Error ? excepcion.stack : undefined,
      );
    } else {
      this.logger.warn(registro);
    }

    const cuerpo: RespuestaError = {
      exito: false,
      codigoEstado,
      codigoError,
      mensaje,
      ruta: solicitud.originalUrl,
      marcaTiempo: new Date().toISOString(),
    };

    respuesta.status(codigoEstado).json(cuerpo);
  }
}

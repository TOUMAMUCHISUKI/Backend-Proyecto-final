import { Injectable, Logger, NestMiddleware } from '@nestjs/common';
import { NextFunction, Request, Response } from 'express';

@Injectable()
export class MiddlewareRegistroPeticiones implements NestMiddleware {
  private readonly logger = new Logger('HTTP');

  use(solicitud: Request, respuesta: Response, siguiente: NextFunction): void {
    const inicio = Date.now();

    respuesta.on('finish', () => {
      const duracion = Date.now() - inicio;
      this.logger.log(
        `${solicitud.method} ${solicitud.originalUrl} ${respuesta.statusCode} ${duracion}ms`,
      );
    });

    siguiente();
  }
}

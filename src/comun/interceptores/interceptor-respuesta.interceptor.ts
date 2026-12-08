import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Response } from 'express';
import { map, Observable } from 'rxjs';

interface CuerpoConEnlaces {
  datos: unknown;
  _enlaces: unknown;
}

function tieneEnlaces(valor: unknown): valor is CuerpoConEnlaces {
  return (
    typeof valor === 'object' &&
    valor !== null &&
    'datos' in valor &&
    '_enlaces' in valor
  );
}

@Injectable()
export class InterceptorRespuesta implements NestInterceptor {
  intercept(
    contexto: ExecutionContext,
    siguiente: CallHandler,
  ): Observable<unknown> {
    const respuesta = contexto.switchToHttp().getResponse<Response>();

    return siguiente.handle().pipe(
      map((resultado: unknown) => {
        const codigoEstado = respuesta.statusCode || 200;
        if (codigoEstado === 204) {
          return undefined;
        }

        const cuerpo: Record<string, unknown> = {
          exito: true,
          codigoEstado,
          marcaTiempo: new Date().toISOString(),
          datos: tieneEnlaces(resultado) ? resultado.datos : resultado,
        };

        if (tieneEnlaces(resultado)) {
          cuerpo._enlaces = resultado._enlaces;
        }

        return cuerpo;
      }),
    );
  }
}

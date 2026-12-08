import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Request } from 'express';
import { map, Observable } from 'rxjs';

interface Enlace {
  href: string;
  method: 'GET' | 'POST';
}

type RecursoConEnlaces = Record<string, unknown> & {
  _links: Record<string, Enlace>;
};

@Injectable()
export class InterceptorHateoas implements NestInterceptor {
  intercept(
    contexto: ExecutionContext,
    siguiente: CallHandler,
  ): Observable<unknown> {
    const solicitud = contexto.switchToHttp().getRequest<Request>();

    return siguiente.handle().pipe(
      map((datos: unknown) => this.agregarEnlaces(datos, solicitud.path)),
    );
  }

  private agregarEnlaces(datos: unknown, ruta: string): unknown {
    if (Array.isArray(datos)) {
      const elementos = datos.map((elemento) =>
        this.agregarEnlaces(elemento, ruta),
      );

      return {
        elementos,
        _links: {
          self: { href: ruta, method: 'GET' },
        },
      };
    }

    if (!datos || typeof datos !== 'object') {
      return datos;
    }

    const recurso = datos as Record<string, unknown>;
    const id = recurso.id;
    const rutaColeccion = ruta.replace(/\/+$/, '');
    const idCodificado =
      id === undefined || id === null ? null : encodeURIComponent(String(id));
    const rutaIncluyeId =
      idCodificado !== null && rutaColeccion.endsWith(`/${idCodificado}`);
    const rutaElemento =
      idCodificado === null || rutaIncluyeId
        ? rutaColeccion
        : `${rutaColeccion}/${idCodificado}`;
    const enlaceColeccion =
      idCodificado !== null && rutaIncluyeId
        ? rutaColeccion.slice(0, -idCodificado.length - 1) || '/'
        : rutaColeccion;

    const enlaces: Record<string, Enlace> = {
      self: { href: rutaElemento || '/', method: 'GET' },
    };

    if (idCodificado !== null && enlaceColeccion !== rutaElemento) {
      enlaces.collection = { href: enlaceColeccion, method: 'GET' };
    }

    return {
      ...recurso,
      _links: enlaces,
    } satisfies RecursoConEnlaces;
  }
}

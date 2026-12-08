import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { Request } from 'express';

interface SolicitudConUsuario extends Request {
  user?: Record<string, unknown>;
}

export const UsuarioActual = createParamDecorator(
  (dato: string | undefined, contexto: ExecutionContext) => {
    const solicitud =
      contexto.switchToHttp().getRequest<SolicitudConUsuario>();

    return dato ? solicitud.user?.[dato] : solicitud.user;
  },
);

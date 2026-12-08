import {
  CanActivate,
  ExecutionContext,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Request } from 'express';
import { CLAVE_ROLES } from '../decoradores/roles.decorador';
import { RolUsuario } from '../enumeraciones/rol-usuario.enum';

interface SolicitudConUsuario extends Request {
  user?: {
    rol?: RolUsuario;
  };
}

@Injectable()
export class GuardiaRoles implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(contexto: ExecutionContext): boolean {
    const roles = this.reflector.getAllAndOverride<RolUsuario[]>(
      CLAVE_ROLES,
      [contexto.getHandler(), contexto.getClass()],
    );

    if (!roles?.length) {
      return true;
    }

    const solicitud = contexto
      .switchToHttp()
      .getRequest<SolicitudConUsuario>();

    return Boolean(solicitud.user?.rol && roles.includes(solicitud.user.rol));
  }
}

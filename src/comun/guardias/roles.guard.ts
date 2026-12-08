import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Request } from 'express';
import { ROLES_CLAVE } from '../decoradores/roles.decorator';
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
      ROLES_CLAVE,
      [contexto.getHandler(), contexto.getClass()],
    );

    if (!roles?.length) {
      return true;
    }

    const solicitud = contexto
      .switchToHttp()
      .getRequest<SolicitudConUsuario>();

    if (!solicitud.user?.rol || !roles.includes(solicitud.user.rol)) {
      throw new ForbiddenException(
        'No tienes permisos para realizar esta acción',
      );
    }

    return true;
  }
}

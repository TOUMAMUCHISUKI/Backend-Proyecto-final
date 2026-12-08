import 'reflect-metadata';
import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { ROLES_CLAVE } from '../decoradores/roles.decorator';
import { RolUsuario } from '../enumeraciones/rol-usuario.enum';
import { GuardiaRoles } from './roles.guard';

describe('GuardiaRoles', () => {
  const manejador = () => undefined;
  const controlador = class ControladorPrueba {};
  const guardia = new GuardiaRoles(new Reflector());

  function crearContexto(rol?: RolUsuario): ExecutionContext {
    return new ExecutionContextHost(
      [{ user: rol ? { rol } : undefined }],
      controlador,
      manejador,
    );
  }

  beforeEach(() => {
    Reflect.deleteMetadata(ROLES_CLAVE, manejador);
  });

  it('permite el paso cuando no hay roles requeridos', () => {
    expect(guardia.canActivate(crearContexto())).toBe(true);
  });

  it('permite el paso cuando el rol coincide', () => {
    Reflect.defineMetadata(ROLES_CLAVE, [RolUsuario.ADMIN], manejador);

    expect(guardia.canActivate(crearContexto(RolUsuario.ADMIN))).toBe(true);
  });

  it('lanza ForbiddenException cuando el rol no coincide', () => {
    Reflect.defineMetadata(ROLES_CLAVE, [RolUsuario.ADMIN], manejador);

    expect(() => guardia.canActivate(crearContexto(RolUsuario.VECINO))).toThrow(
      'No tienes permisos para realizar esta acción',
    );
  });
});

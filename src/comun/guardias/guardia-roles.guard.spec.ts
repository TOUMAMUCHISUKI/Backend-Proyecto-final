import 'reflect-metadata';
import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { CLAVE_ROLES } from '../decoradores/roles.decorador';
import { RolUsuario } from '../enumeraciones/rol-usuario.enum';
import { GuardiaRoles } from './guardia-roles.guard';

describe('GuardiaRoles', () => {
  const manejador = () => undefined;
  const controlador = class ControladorPrueba {};
  const reflector = new Reflector();
  const guardia = new GuardiaRoles(reflector);

  beforeEach(() => {
    Reflect.defineMetadata(
      CLAVE_ROLES,
      [RolUsuario.ADMINISTRADOR],
      manejador,
    );
  });

  function crearContexto(rol?: RolUsuario): ExecutionContext {
    return new ExecutionContextHost([
      { user: rol ? { rol } : undefined },
    ], controlador, manejador);
  }

  it('permite el rol que autoriza la ruta', () => {
    expect(
      guardia.canActivate(crearContexto(RolUsuario.ADMINISTRADOR)),
    ).toBe(true);
  });

  it('evalúa roles nuevos declarados mediante @Roles', () => {
    Reflect.defineMetadata(
      CLAVE_ROLES,
      [RolUsuario.GESTOR_ACOPIO],
      manejador,
    );

    expect(
      guardia.canActivate(crearContexto(RolUsuario.GESTOR_ACOPIO)),
    ).toBe(true);
    expect(guardia.canActivate(crearContexto(RolUsuario.USUARIO))).toBe(false);
  });

  it('rechaza roles distintos y solicitudes sin usuario', () => {
    expect(guardia.canActivate(crearContexto(RolUsuario.USUARIO))).toBe(false);
    expect(guardia.canActivate(crearContexto())).toBe(false);
  });
});

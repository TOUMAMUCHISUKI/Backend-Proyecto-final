import { NotFoundException } from '@nestjs/common';
import { RolUsuario } from '../../comun/enumeraciones/rol-usuario.enum';
import { UsuariosService } from './usuarios.service';

describe('UsuariosService', () => {
  function crearServicio(usuarioRepo: any, perfilRepo: any) {
    return new UsuariosService(usuarioRepo, perfilRepo, {} as never);
  }

  it('actualiza el perfil completo', async () => {
    const perfil = { biografia: null };
    const usuario = { id: 'u1', nombre: 'Viejo', barrio: 'Viejo', telefono: null, perfil };
    const usuarioRepo = {
      findOne: jest.fn().mockResolvedValue(usuario),
      save: jest.fn().mockImplementation(async (valor) => valor),
    };
    const perfilRepo = {
      create: jest.fn(),
      save: jest.fn().mockImplementation(async (valor) => valor),
    };
    const servicio = crearServicio(usuarioRepo, perfilRepo);

    const resultado = await servicio.actualizarPerfil(1, {
      nombreCompleto: 'Nuevo Nombre',
      barrio: 'San Miguel',
      telefono: '3001234567',
      biografia: 'Intercambios comunitarios',
    });

    expect(resultado.nombre).toBe('Nuevo Nombre');
    expect(resultado.perfil?.biografia).toBe('Intercambios comunitarios');
  });

  it('cambia el rol', async () => {
    const usuario = { id: 1, rol: RolUsuario.USUARIO };
    const usuarioRepo = {
      findOne: jest.fn().mockResolvedValue(usuario),
      save: jest.fn().mockImplementation(async (valor) => valor),
    };
    const servicio = crearServicio(usuarioRepo, {});
    const resultado = await servicio.cambiarRol(1, RolUsuario.ADMINISTRADOR);
    expect(resultado.rol).toBe(RolUsuario.ADMINISTRADOR);
  });

  it('lanza 404 si el usuario no existe', async () => {
    const usuarioRepo = { findOne: jest.fn().mockResolvedValue(null) };
    const servicio = crearServicio(usuarioRepo, {});
    await expect(
      servicio.cambiarRol(999, RolUsuario.ADMINISTRADOR),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});

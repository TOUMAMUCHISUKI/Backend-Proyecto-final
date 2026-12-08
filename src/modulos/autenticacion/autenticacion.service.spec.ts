import { ConflictException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { RolUsuario } from '../../comun/enumeraciones/rol-usuario.enum';
import { UsuariosService } from '../usuarios/usuarios.service';
import { NotificacionesService } from '../notificaciones/notificaciones.service';
import { AutenticacionService } from './autenticacion.service';

jest.mock('bcrypt');

describe('AutenticacionService', () => {
  let usuarios: jest.Mocked<Pick<UsuariosService, 'buscarPorCorreo' | 'crear'>>;
  let jwt: jest.Mocked<Pick<JwtService, 'signAsync'>>;
  let notificaciones: jest.Mocked<Pick<NotificacionesService, 'enviarBienvenida'>>;
  let configuracion: jest.Mocked<Pick<ConfigService, 'get'>>;
  let servicio: AutenticacionService;

  beforeEach(() => {
    usuarios = {
      buscarPorCorreo: jest.fn(),
      crear: jest.fn(),
    };
    jwt = { signAsync: jest.fn().mockResolvedValue('token-jwt') };
    notificaciones = { enviarBienvenida: jest.fn().mockResolvedValue(undefined) };
    configuracion = { get: jest.fn().mockReturnValue(10) };
    servicio = new AutenticacionService(
      usuarios as unknown as UsuariosService,
      jwt as unknown as JwtService,
      configuracion as unknown as ConfigService,
      notificaciones as unknown as NotificacionesService,
    );
  });

  it('registra, cifra y envia bienvenida', async () => {
    usuarios.buscarPorCorreo.mockResolvedValue(null);
    (bcrypt.hash as jest.Mock).mockResolvedValue('hash-seguro');
    usuarios.crear.mockResolvedValue({
      id: 'usuario-1',
      correo: 'milton@mocoa.co',
      contrasenaHash: 'hash-seguro',
      nombre: 'Milton',
      barrio: 'Centro',
      rol: RolUsuario.VECINO,
      activo: true,
    } as never);

    const resultado = await servicio.registrar({
      correo: 'milton@mocoa.co',
      contrasena: 'ClaveSegura1',
      nombreCompleto: 'Milton',
      barrio: 'Centro',
    });

    expect(bcrypt.hash).toHaveBeenCalledWith('ClaveSegura1', 10);
    expect(notificaciones.enviarBienvenida).toHaveBeenCalledWith(
      'milton@mocoa.co',
      'Milton',
      'Centro',
    );
    expect(resultado.tokenAcceso).toBe('token-jwt');
    expect(resultado.usuario).not.toHaveProperty('contrasenaHash');
  });

  it('rechaza correo duplicado con 409', async () => {
    usuarios.buscarPorCorreo.mockResolvedValue({ id: 'existente' } as never);
    await expect(
      servicio.registrar({
        correo: 'existente@mocoa.co',
        contrasena: 'ClaveSegura1',
        nombreCompleto: 'Otro',
        barrio: 'Centro',
      }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('genera JWT al iniciar sesion', async () => {
    const usuario = {
      id: 'usuario-1',
      correo: 'milton@mocoa.co',
      rol: RolUsuario.VECINO,
      contrasenaHash: 'hash',
    } as never;
    const resultado = await servicio.iniciarSesion(usuario);
    expect(jwt.signAsync).toHaveBeenCalledWith({
      sub: 'usuario-1',
      correo: 'milton@mocoa.co',
      rol: RolUsuario.VECINO,
    });
    expect(resultado.tokenAcceso).toBe('token-jwt');
  });
});

import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Namespace, Socket } from 'socket.io';
import { Repository } from 'typeorm';
import { RolUsuario } from '../../comun/enumeraciones/rol-usuario.enum';
import { IntercambiosRepository } from '../intercambios/repositorios/intercambios.repository';
import { MensajeChat } from '../intercambios/entidades/mensaje-chat.entity';
import { Usuario } from '../usuarios/entidades/usuario.entity';
import {
  normalizarSlugBarrio,
  TiempoRealGateway,
} from './tiempo-real.gateway';

describe('TiempoRealGateway', () => {
  const usuarioJwt = {
    sub: 22,
    correo: 'vecino@example.org',
    rol: RolUsuario.USUARIO,
  };
  let gateway: TiempoRealGateway;
  let jwt: jest.Mocked<Pick<JwtService, 'verifyAsync'>>;
  let mensajes: { create: jest.Mock; save: jest.Mock };
  let usuarios: { findOne: jest.Mock };
  let intercambios: jest.Mocked<Pick<IntercambiosRepository, 'participa'>>;
  let emitirSala: jest.Mock;
  let unirse: jest.Mock;

  function crearSocket(
    handshake: Partial<Socket['handshake']> = {},
  ): Socket {
    return {
      id: 'socket-prueba',
      handshake: {
        auth: {},
        headers: {},
        query: {},
        ...handshake,
      },
      data: {},
      connected: true,
      emit: jest.fn(),
      disconnect: jest.fn(),
      join: unirse,
    } as unknown as Socket;
  }

  async function autenticar(cliente: Socket): Promise<void> {
    await gateway.handleConnection(cliente);
  }

  beforeEach(() => {
    jwt = {
      verifyAsync: jest.fn().mockResolvedValue(usuarioJwt),
    };
    mensajes = {
      create: jest.fn((datos) => datos as MensajeChat),
      save: jest.fn().mockImplementation(async (mensaje) => ({
        ...mensaje,
        id: 8,
        creadoEn: new Date('2026-12-09T05:00:00.000Z'),
      })),
    };
    intercambios = {
      participa: jest.fn().mockResolvedValue(true),
    };
    usuarios = {
      findOne: jest.fn().mockResolvedValue({ id: 22, nombre: 'Vecino' }),
    };
    gateway = new TiempoRealGateway(
      jwt as unknown as JwtService,
      { getOrThrow: jest.fn().mockReturnValue('secreto-jwt-de-pruebas') } as unknown as ConfigService,
      mensajes as unknown as Repository<MensajeChat>,
      usuarios as unknown as Pick<Repository<Usuario>, 'findOne'>,
      intercambios as unknown as IntercambiosRepository,
    );
    emitirSala = jest.fn();
    unirse = jest.fn().mockResolvedValue(undefined);
    gateway.server = {
      to: jest.fn().mockReturnValue({ emit: emitirSala }),
      sockets: new Map(),
    } as unknown as Namespace;
    jest.spyOn(Logger.prototype, 'warn').mockImplementation();
    jest.spyOn(Logger.prototype, 'log').mockImplementation();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('rechaza una conexión cuando falta el token', async () => {
    const cliente = crearSocket();

    await autenticar(cliente);

    expect(cliente.emit).toHaveBeenCalledWith(
      'error_autenticacion',
      expect.objectContaining({ codigo: 'TOKEN_REQUERIDO' }),
    );
    expect(cliente.disconnect).toHaveBeenCalledWith(true);
    expect(jwt.verifyAsync).not.toHaveBeenCalled();
  });

  it('desconecta cuando el token no es válido', async () => {
    jwt.verifyAsync.mockRejectedValue(new Error('firma inválida'));
    const cliente = crearSocket({ auth: { token: 'token-no-valido' } });

    await autenticar(cliente);

    expect(cliente.emit).toHaveBeenCalledWith(
      'error_autenticacion',
      expect.objectContaining({ codigo: 'TOKEN_INVALIDO' }),
    );
    expect(cliente.disconnect).toHaveBeenCalledWith(true);
  });

  it('autentica JWT válido y emite conexion_lista sin datos sensibles', async () => {
    const cliente = crearSocket({ auth: { token: 'token-valido' } });

    await autenticar(cliente);

    expect(jwt.verifyAsync).toHaveBeenCalledWith('token-valido', {
      secret: 'secreto-jwt-de-pruebas',
    });
    expect(cliente.data).toMatchObject({
      usuario: {
        id: usuarioJwt.sub,
        correo: usuarioJwt.correo,
        rol: usuarioJwt.rol,
      },
      autenticado: true,
    });
    expect(cliente.emit).toHaveBeenCalledWith(
      'conexion_lista',
      expect.objectContaining({
        usuario: { id: 22, nombre: 'Vecino' },
      }),
    );
    expect(unirse).toHaveBeenCalledWith('usuario:22');
    expect(JSON.stringify((cliente.emit as jest.Mock).mock.calls)).not.toContain(
      usuarioJwt.correo,
    );
  });

  it.each([
    ['Authorization', { headers: { authorization: 'Bearer encabezado' } }],
    ['query', { query: { token: 'token-query' } }],
  ])('acepta token desde %s', async (_nombre, handshake) => {
    const cliente = crearSocket(handshake);

    await autenticar(cliente);

    expect(jwt.verifyAsync).toHaveBeenCalled();
    expect(cliente.data.autenticado).toBe(true);
  });

  it('espera la autenticación antes de permitir unirse a una sala', async () => {
    let resolver!: (payload: typeof usuarioJwt) => void;
    jwt.verifyAsync.mockReturnValue(
      new Promise((resolve) => {
        resolver = resolve;
      }) as never,
    );
    const cliente = crearSocket({ auth: { token: 'token-pendiente' } });

    const conexion = gateway.handleConnection(cliente);
    const solicitudSala = gateway.unirseSalaIntercambio(cliente, {
      intercambioId: 7,
    });
    expect(unirse).not.toHaveBeenCalled();

    resolver(usuarioJwt);
    await Promise.all([conexion, solicitudSala]);

    expect(intercambios.participa).toHaveBeenCalledWith(7, 22);
    expect(unirse).toHaveBeenCalledWith('usuario:22');
    expect(unirse).toHaveBeenCalledWith('intercambio:7');
  });

  it('no admite a un usuario ajeno a la sala de intercambio', async () => {
    intercambios.participa.mockResolvedValue(false);
    const cliente = crearSocket({ auth: { token: 'token-valido' } });
    await autenticar(cliente);

    await gateway.unirseSalaIntercambio(cliente, { intercambioId: 7 });

    expect(cliente.emit).toHaveBeenCalledWith(
      'error_sala',
      expect.objectContaining({ codigo: 'PARTICIPACION_REQUERIDA' }),
    );
    expect(unirse).not.toHaveBeenCalledWith('intercambio:7');
  });

  it('valida ID y normaliza barrio antes de unirse a una sala', async () => {
    const cliente = crearSocket({ auth: { token: 'token-valido' } });
    await autenticar(cliente);

    await gateway.unirseSalaIntercambio(cliente, { intercambioId: 0 });
    await gateway.unirseSalaBarrio(cliente, { barrio: 'Olímpico' });

    expect(unirse).toHaveBeenCalledWith('usuario:22');
    expect(unirse).toHaveBeenCalledWith('barrio:olimpico');
    expect(normalizarSlugBarrio('  San José  ')).toBe('san-jose');
    expect(normalizarSlugBarrio(' '.repeat(101))).toBeNull();
  });

  it('no persiste mensajes vacíos, demasiado largos ni para intercambios ajenos', async () => {
    const cliente = crearSocket({ auth: { token: 'token-valido' } });
    await autenticar(cliente);

    await gateway.enviarMensaje(cliente, {
      intercambioId: 7,
      contenido: '   ',
    });
    await gateway.enviarMensaje(cliente, {
      intercambioId: 7,
      contenido: 'x'.repeat(501),
    });
    intercambios.participa.mockResolvedValue(false);
    await gateway.enviarMensaje(cliente, {
      intercambioId: 7,
      contenido: 'Hola',
    });

    expect(mensajes.save).not.toHaveBeenCalled();
    expect(emitirSala).not.toHaveBeenCalled();
  });

  it('informa el fallo de persistencia sin difundir el mensaje', async () => {
    mensajes.save.mockRejectedValue(new Error('fallo de base'));
    const cliente = crearSocket({ auth: { token: 'token-valido' } });
    await autenticar(cliente);

    await gateway.enviarMensaje(cliente, {
      intercambioId: 7,
      contenido: 'Hola',
    });

    expect(cliente.emit).toHaveBeenCalledWith(
      'error_mensaje',
      expect.objectContaining({ codigo: 'ERROR_PERSISTENCIA' }),
    );
    expect(emitirSala).not.toHaveBeenCalled();
  });

  it('persiste el mensaje del usuario autenticado y luego lo difunde', async () => {
    const cliente = crearSocket({ auth: { token: 'token-valido' } });
    await autenticar(cliente);

    const resultado = await gateway.enviarMensaje(cliente, {
      intercambioId: 7,
      contenido: '  Hola  ',
    });

    expect(mensajes.create).toHaveBeenCalledWith({
      intercambio: { id: 7 },
      usuario: { id: 22 },
      contenido: 'Hola',
    });
    expect(emitirSala).toHaveBeenCalledWith(
      'nuevo_mensaje',
      expect.objectContaining({
        usuarioId: 22,
        nombre: 'Vecino',
        contenido: 'Hola',
      }),
    );
    expect(resultado).toMatchObject({ mensajeId: 8, intercambioId: 7 });
    expect(mensajes.save.mock.invocationCallOrder[0]).toBeLessThan(
      emitirSala.mock.invocationCallOrder[0],
    );
  });

  it('envía resultados de correo solo a las sesiones del usuario destinatario', async () => {
    gateway.notificarResultadoCorreo(
      22,
      'solicitud_intercambio',
      7,
      false,
    );

    expect(gateway.server.to).toHaveBeenCalledWith('usuario:22');
    expect(emitirSala).toHaveBeenCalledWith(
      'notificacion_correo',
      expect.objectContaining({
        tipo: 'solicitud_intercambio',
        referenciaId: 7,
        enviado: false,
      }),
    );
    expect(JSON.stringify(emitirSala.mock.calls)).not.toContain(
      usuarioJwt.correo,
    );
  });

  it('conserva el éxito si el mensaje persiste pero falla su difusión', async () => {
    emitirSala.mockImplementation(() => {
      throw new Error('socket desconectado');
    });
    const cliente = crearSocket({ auth: { token: 'token-valido' } });
    await autenticar(cliente);

    await expect(
      gateway.enviarMensaje(cliente, {
        intercambioId: 7,
        contenido: 'Mensaje confirmado',
      }),
    ).resolves.toMatchObject({ mensajeId: 8, contenido: 'Mensaje confirmado' });

    expect(mensajes.save).toHaveBeenCalled();
    expect(cliente.emit).not.toHaveBeenCalledWith(
      'error_mensaje',
      expect.anything(),
    );
  });

  it('difunde eventos globales únicamente a sockets autenticados', () => {
    const autenticado = crearSocket();
    const anonimo = crearSocket();
    (autenticado.data as Record<string, unknown>).autenticado = true;
    (anonimo.data as Record<string, unknown>).autenticado = false;
    gateway.server.sockets.set('valido', autenticado);
    gateway.server.sockets.set('anonimo', anonimo);

    gateway.difundirNuevaJornadaAcopio({
      id: 4,
      nombre: 'Punto Centro',
      barrio: 'Centro',
      gestor: { correo: 'privado@example.org' },
    });

    expect(autenticado.emit).toHaveBeenCalledWith(
      'nueva_jornada_acopio',
      { puntoId: 4, nombre: 'Punto Centro', barrio: 'Centro' },
    );
    expect(anonimo.emit).not.toHaveBeenCalled();
  });
});

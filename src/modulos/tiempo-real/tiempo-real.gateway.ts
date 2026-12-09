import { Logger } from '@nestjs/common';
import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayDisconnect,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { Namespace, Socket } from 'socket.io';
import { Repository } from 'typeorm';
import { IntercambiosRepository } from '../intercambios/repositorios/intercambios.repository';
import { MensajeChat } from '../intercambios/entidades/mensaje-chat.entity';
import { Usuario } from '../usuarios/entidades/usuario.entity';

interface PayloadJwt {
  sub: number;
  correo: string;
  rol: string;
}

interface UsuarioSocket {
  id: number;
  correo: string;
  rol: string;
}

interface DatosSocket {
  autenticado?: boolean;
  autenticacion?: Promise<UsuarioSocket>;
  nombre?: string;
  usuario?: UsuarioSocket;
}

function esObjeto(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === 'object' && valor !== null;
}

function idPositivo(valor: unknown): valor is number {
  return Number.isSafeInteger(valor) && Number(valor) > 0;
}

function texto(valor: unknown, maximo = 200): string | undefined {
  return typeof valor === 'string' && valor.trim().length <= maximo
    ? valor.trim()
    : undefined;
}

export function normalizarSlugBarrio(barrio: string): string | null {
  if (typeof barrio !== 'string') return null;
  if (barrio.trim().length === 0 || barrio.length > 100) return null;
  const slug = barrio
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9-]/g, '')
    .replace(/-{2,}/g, '-')
    .replace(/^-|-$/g, '');

  return slug.length > 0 && slug.length <= 100 ? slug : null;
}

@WebSocketGateway({
  namespace: '/tiempo-real',
  cors: { origin: '*' },
})
export class TiempoRealGateway
  implements OnGatewayConnection, OnGatewayDisconnect
{
  @WebSocketServer()
  server!: Namespace;

  private readonly logger = new Logger(TiempoRealGateway.name);

  constructor(
    private readonly jwtService: JwtService,
    private readonly configuracion: ConfigService,
    @InjectRepository(MensajeChat)
    private readonly mensajes: Repository<MensajeChat>,
    @InjectRepository(Usuario)
    private readonly usuarios: Pick<Repository<Usuario>, 'findOne'>,
    private readonly intercambios: IntercambiosRepository,
  ) {}

  async handleConnection(cliente: Socket): Promise<void> {
    const datos = cliente.data as DatosSocket;
    datos.autenticado = false;
    const token = this.extraerToken(cliente);

    if (!token) {
      this.rechazarConexion(cliente, 'TOKEN_REQUERIDO', 'Se requiere un JWT válido.');
      return;
    }

    const secreto = this.configuracion.getOrThrow<string>('JWT_SECRETO');
    const autenticacion = (async () => {
      const payload = await this.jwtService.verifyAsync<PayloadJwt>(token, {
        secret: secreto,
      });
      if (
        !idPositivo(payload?.sub) ||
        typeof payload.correo !== 'string' ||
        payload.correo.trim().length === 0 ||
        payload.correo.length > 254 ||
        typeof payload.rol !== 'string' ||
        payload.rol.trim().length === 0 ||
        payload.rol.length > 50
      ) {
        throw new Error('El payload JWT no contiene un usuario válido.');
      }

      const usuario = {
        id: payload.sub,
        correo: payload.correo,
        rol: payload.rol,
      };
      const datosPublicos = await this.usuarios.findOne({
        where: { id: usuario.id, activo: true },
        select: { id: true, nombre: true },
      });
      if (!datosPublicos) {
        throw new Error('El usuario autenticado no existe o está inactivo.');
      }
      datos.usuario = usuario;
      datos.nombre = datosPublicos.nombre;
      datos.autenticado = true;
      await cliente.join(this.salaUsuario(usuario.id));
      return usuario;
    })();
    datos.autenticacion = autenticacion;

    try {
      const usuario = await autenticacion;
      this.logger.log(
        `Socket conectado | usuarioId=${usuario.id} | rol=${usuario.rol} | socketId=${cliente.id}`,
      );
      cliente.emit('conexion_lista', {
        mensaje: 'Conexión autenticada',
        usuario: { id: usuario.id, nombre: datos.nombre },
        marcaTiempo: new Date().toISOString(),
      });
    } catch {
      this.rechazarConexion(
        cliente,
        'TOKEN_INVALIDO',
        'El JWT es inválido, expiró o no contiene un usuario válido.',
      );
    }
  }

  handleDisconnect(cliente: Socket): void {
    const datos = cliente.data as DatosSocket;
    if (datos.usuario) {
      this.logger.log(
        `Socket desconectado | usuarioId=${datos.usuario.id} | socketId=${cliente.id}`,
      );
      return;
    }
    this.logger.log(`Socket desconectado | socketId=${cliente.id}`);
  }

  @SubscribeMessage('unirse_sala_intercambio')
  async unirseSalaIntercambio(
    @ConnectedSocket() cliente: Socket,
    @MessageBody() payload: unknown,
  ) {
    const usuario = await this.usuarioAutenticado(cliente);
    if (!usuario) return;
    const intercambioId =
      esObjeto(payload) && idPositivo(payload.intercambioId)
        ? payload.intercambioId
        : null;
    if (!intercambioId) {
      this.emitirErrorSala(cliente, 'ID_INTERCAMBIO_INVALIDO');
      return;
    }

    if (!(await this.intercambios.participa(intercambioId, usuario.id))) {
      this.emitirErrorSala(cliente, 'PARTICIPACION_REQUERIDA', intercambioId);
      return;
    }

    const sala = `intercambio:${intercambioId}`;
    await cliente.join(sala);
    this.logger.log(
      `Socket unido a sala | usuarioId=${usuario.id} | sala=${sala} | socketId=${cliente.id}`,
    );
    return { sala, mensaje: 'Unido a la sala del intercambio.' };
  }

  @SubscribeMessage('unirse_sala_barrio')
  async unirseSalaBarrio(
    @ConnectedSocket() cliente: Socket,
    @MessageBody() payload: unknown,
  ) {
    const usuario = await this.usuarioAutenticado(cliente);
    if (!usuario) return;
    const barrio =
      esObjeto(payload) && typeof payload.barrio === 'string'
        ? payload.barrio
        : '';
    const slug = normalizarSlugBarrio(barrio);
    if (!slug) {
      this.emitirErrorSala(cliente, 'BARRIO_INVALIDO');
      return;
    }

    const sala = `barrio:${slug}`;
    await cliente.join(sala);
    this.logger.log(
      `Socket unido a sala | usuarioId=${usuario.id} | sala=${sala} | socketId=${cliente.id}`,
    );
    return { sala, mensaje: 'Unido a la sala del barrio.' };
  }

  @SubscribeMessage('enviar_mensaje')
  async enviarMensaje(
    @ConnectedSocket() cliente: Socket,
    @MessageBody() payload: unknown,
  ) {
    const usuario = await this.usuarioAutenticado(cliente);
    if (!usuario) return;

    const intercambioId =
      esObjeto(payload) && idPositivo(payload.intercambioId)
        ? payload.intercambioId
        : null;
    const contenido =
      esObjeto(payload) && typeof payload.contenido === 'string'
        ? payload.contenido.trim()
        : '';
    if (
      !intercambioId ||
      contenido.length === 0 ||
      contenido.length > 500
    ) {
      cliente.emit('error_mensaje', {
        codigo: 'MENSAJE_INVALIDO',
        mensaje: 'El mensaje debe tener entre 1 y 500 caracteres.',
      });
      return;
    }

    if (!(await this.intercambios.participa(intercambioId, usuario.id))) {
      this.emitirErrorSala(cliente, 'PARTICIPACION_REQUERIDA', intercambioId);
      return;
    }

    let mensaje: MensajeChat;
    try {
      mensaje = await this.mensajes.save(
        this.mensajes.create({
          intercambio: { id: intercambioId },
          usuario: { id: usuario.id },
          contenido,
        }),
      );
    } catch {
      this.logger.warn(
        `No fue posible persistir un mensaje | intercambioId=${intercambioId} | usuarioId=${usuario.id}`,
      );
      cliente.emit('error_mensaje', {
        codigo: 'ERROR_PERSISTENCIA',
        mensaje: 'No fue posible guardar el mensaje. Inténtalo nuevamente.',
      });
      return;
    }

    const evento = {
      mensajeId: mensaje.id,
      intercambioId,
      usuarioId: usuario.id,
      nombre: (cliente.data as DatosSocket).nombre,
      contenido,
      marcaTiempo:
        mensaje.creadoEn instanceof Date
          ? mensaje.creadoEn.toISOString()
          : new Date().toISOString(),
    };
    try {
      this.server
        .to(`intercambio:${intercambioId}`)
        .emit('nuevo_mensaje', evento);
    } catch {
      this.logger.warn(
        `El mensaje ${mensaje.id} quedó persistido, pero no se pudo difundir al intercambio ${intercambioId}.`,
      );
    }
    this.logger.log(
      `Mensaje de chat persistido | intercambioId=${intercambioId} | usuarioId=${usuario.id}`,
    );
    return evento;
  }

  notificarNuevoArticuloBarrio(barrio: string, articulo: unknown): void {
    const slug = normalizarSlugBarrio(barrio);
    if (!slug) return;
    const registro = esObjeto(articulo) ? articulo : {};
    const payload = {
      ...(idPositivo(registro.id) ? { articuloId: registro.id } : {}),
      ...(texto(registro.titulo, 200)
        ? { titulo: texto(registro.titulo, 200) }
        : {}),
      barrio,
      ...(texto(registro.tipo, 100) ? { tipo: texto(registro.tipo, 100) } : {}),
    };
    this.server
      ?.to(`barrio:${slug}`)
      .emit('nuevo_articulo_barrio', payload);
  }

  notificarCambioEstadoIntercambio(
    intercambioId: number,
    payload: unknown,
  ): void {
    if (!idPositivo(intercambioId)) return;
    const registro = esObjeto(payload) ? payload : {};
    this.server
      ?.to(`intercambio:${intercambioId}`)
      .emit('estado_intercambio_actualizado', {
        intercambioId,
        ...(texto(registro.estado, 40) ? { estado: texto(registro.estado, 40) } : {}),
        marcaTiempo: new Date().toISOString(),
      });
  }

  notificarResultadoCorreo(
    usuarioId: number,
    tipo:
      | 'solicitud_intercambio'
      | 'intercambio_aceptado'
      | 'comprobante_acopio',
    referenciaId: number,
    enviado: boolean,
  ): void {
    if (!idPositivo(usuarioId) || !idPositivo(referenciaId)) return;
    this.server?.to(this.salaUsuario(usuarioId)).emit('notificacion_correo', {
      tipo,
      referenciaId,
      enviado,
      marcaTiempo: new Date().toISOString(),
    });
  }

  difundirNuevaJornadaAcopio(puntoAcopio: unknown): void {
    const registro = esObjeto(puntoAcopio) ? puntoAcopio : {};
    this.difundirAutenticados('nueva_jornada_acopio', {
      ...(idPositivo(registro.id) ? { puntoId: registro.id } : {}),
      ...(texto(registro.nombre, 120)
        ? { nombre: texto(registro.nombre, 120) }
        : {}),
      ...(texto(registro.barrio, 100)
        ? { barrio: texto(registro.barrio, 100) }
        : {}),
    });
  }

  difundirActualizacionAcopio(payload: unknown): void {
    const registro = esObjeto(payload) ? payload : {};
    const leerNumero = (valor: unknown) =>
      typeof valor === 'number' ||
      (typeof valor === 'string' && valor.trim() !== '')
        ? Number(valor)
        : Number.NaN;
    const kilogramos = leerNumero(registro.kilogramosAcumulados);
    const ocupacion = leerNumero(registro.porcentajeOcupacion);
    this.difundirAutenticados('acopio_actualizado', {
      ...(idPositivo(registro.puntoId) ? { puntoId: registro.puntoId } : {}),
      ...(Number.isFinite(kilogramos) && kilogramos >= 0
        ? { kilogramosAcumulados: kilogramos }
        : {}),
      ...(Number.isFinite(ocupacion) && ocupacion >= 0
        ? { porcentajeOcupacion: ocupacion }
        : {}),
    });
  }

  private extraerToken(cliente: Socket): string | null {
    const auth = cliente.handshake.auth?.token;
    if (typeof auth === 'string' && auth.trim()) return auth.trim();

    const authorization = cliente.handshake.headers?.authorization;
    if (typeof authorization === 'string' && authorization.trim()) {
      return authorization.replace(/^Bearer\s+/i, '').trim() || null;
    }

    const query = cliente.handshake.query?.token;
    return typeof query === 'string' && query.trim() ? query.trim() : null;
  }

  private salaUsuario(usuarioId: number): string {
    return `usuario:${usuarioId}`;
  }

  private async usuarioAutenticado(
    cliente: Socket,
  ): Promise<UsuarioSocket | null> {
    const datos = cliente.data as DatosSocket;
    if (!datos.autenticacion) {
      this.rechazarConexion(
        cliente,
        'TOKEN_REQUERIDO',
        'Autentícate antes de emitir eventos.',
      );
      return null;
    }

    try {
      await datos.autenticacion;
    } catch {
      return null;
    }
    return datos.autenticado ? (datos.usuario ?? null) : null;
  }

  private rechazarConexion(
    cliente: Socket,
    codigo: string,
    mensaje: string,
  ): void {
    (cliente.data as DatosSocket).autenticado = false;
    this.logger.warn(
      `Conexión rechazada | motivo=${codigo} | socketId=${cliente.id}`,
    );
    cliente.emit('error_autenticacion', { codigo, mensaje });
    cliente.disconnect(true);
  }

  private emitirErrorSala(
    cliente: Socket,
    codigo: string,
    intercambioId?: number,
  ): void {
    cliente.emit('error_sala', {
      codigo,
      ...(intercambioId ? { sala: `intercambio:${intercambioId}` } : {}),
      mensaje:
        codigo === 'PARTICIPACION_REQUERIDA'
          ? 'No tienes permiso para acceder a esta sala.'
          : 'La solicitud de acceso a la sala no es válida.',
    });
  }

  private difundirAutenticados(evento: string, payload: unknown): void {
    const sockets = this.server?.sockets;
    if (!sockets) return;
    for (const socket of sockets.values()) {
      if ((socket.data as DatosSocket).autenticado === true) {
        socket.emit(evento, payload);
      }
    }
  }
}

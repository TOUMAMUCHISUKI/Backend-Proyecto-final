import {
  ConflictException,
  ForbiddenException,
  Injectable,
  Inject,
  Logger,
  NotFoundException,
  Optional,
  forwardRef,
} from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, QueryRunner } from 'typeorm';
import { EstadoArticulo } from '../../comun/enumeraciones/estado-articulo.enum';
import { EstadoIntercambio } from '../../comun/enumeraciones/estado-intercambio.enum';
import { ArticuloYaReservadoException } from '../../comun/excepciones/articulo-ya-reservado.exception';
import { NotificacionesService } from '../notificaciones/notificaciones.service';
import { Articulo } from '../articulos/entidades/articulo.entity';
import { Usuario } from '../usuarios/entidades/usuario.entity';
import { Intercambio } from './entidades/intercambio.entity';
import { CrearIntercambioDto } from './dtos/crear-intercambio.dto';
import { FiltrarIntercambiosDto } from './dtos/filtrar-intercambios.dto';
import { IntercambiosRepository } from './repositorios/intercambios.repository';
import { TiempoRealGateway } from '../tiempo-real/tiempo-real.gateway';

@Injectable()
export class IntercambiosService {
  private readonly logger = new Logger(IntercambiosService.name);

  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly repositorio: IntercambiosRepository,
    private readonly notificaciones: NotificacionesService,
    @Optional()
    @Inject(forwardRef(() => TiempoRealGateway))
    private readonly tiempoReal?: TiempoRealGateway,
  ) {}

  async solicitar(solicitanteId: number, dto: CrearIntercambioDto) {
    const articulo = await this.dataSource.getRepository(Articulo).findOne({
      where: { id: dto.articuloId },
      relations: { usuario: true },
    });
    if (!articulo) throw new NotFoundException('El articulo no existe.');
    if (articulo.usuario.id === solicitanteId) {
      throw new ConflictException('No puedes solicitar tu propio articulo.');
    }
    if (articulo.estado !== EstadoArticulo.DISPONIBLE) {
      throw new ArticuloYaReservadoException();
    }
    const intercambioRepo = this.dataSource.getRepository(Intercambio);
    const existente = await intercambioRepo.findOne({
      where: {
        articulo: { id: dto.articuloId },
        proponente: { id: solicitanteId },
        estado: EstadoIntercambio.PENDIENTE,
      },
    });
    if (existente) {
      throw new ConflictException('Ya existe una solicitud pendiente para este articulo.');
    }
    const solicitud = intercambioRepo.create({
      estado: EstadoIntercambio.PENDIENTE,
      mensajeInicial: dto.mensajeInicial,
      proponente: { id: solicitanteId } as Usuario,
      receptor: articulo.usuario,
      articulo,
      articulos: [articulo],
    });
    const creada = await intercambioRepo.save(solicitud);
    const correoEnviado = await this.notificaciones.enviarNuevaSolicitud(
      articulo.usuario.correo,
      articulo.usuario.nombre,
      (await this.dataSource.getRepository(Usuario).findOneBy({ id: solicitanteId }))?.nombre ??
        'Vecino',
      articulo.titulo,
      dto.mensajeInicial,
    );
    try {
      this.tiempoReal?.notificarResultadoCorreo?.(
        articulo.usuario.id,
        'solicitud_intercambio',
        creada.id,
        correoEnviado,
      );
    } catch {
      this.logger.warn(
        `La solicitud ${creada.id} quedó guardada, pero no se pudo notificar el resultado del correo en tiempo real.`,
      );
    }
    return creada;
  }

  listarMios(usuarioId: number, filtros: FiltrarIntercambiosDto) {
    return this.repositorio.porUsuario(usuarioId, filtros.estado, filtros.tipo);
  }

  private async iniciarQueryRunner(): Promise<QueryRunner> {
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();
    return queryRunner;
  }

  private notificarCambioEstado(intercambio: Intercambio): void {
    try {
      this.tiempoReal?.notificarCambioEstadoIntercambio(intercambio.id, {
        estado: intercambio.estado,
      });
    } catch {
      this.logger.warn(
        `No fue posible emitir el cambio de estado del intercambio ${intercambio.id}.`,
      );
    }
  }

  async aceptar(intercambioId: number, duenoId: number) {
    const queryRunner = await this.iniciarQueryRunner();
    try {
      const intercambio = await queryRunner.manager
        .getRepository(Intercambio)
        .createQueryBuilder('intercambio')
        .leftJoinAndSelect('intercambio.articulo', 'articulo')
        .leftJoinAndSelect('articulo.usuario', 'dueno')
        .leftJoinAndSelect('intercambio.proponente', 'proponente')
        .where('intercambio.id = :intercambioId', { intercambioId })
        .setLock('pessimistic_write')
        .getOne();
      if (!intercambio) throw new NotFoundException('La solicitud no existe.');
      if (!intercambio.articulo || intercambio.articulo.usuario.id !== duenoId) {
        throw new ForbiddenException('Solo el dueno del articulo puede aceptar.');
      }
      if (intercambio.estado !== EstadoIntercambio.PENDIENTE) {
        throw new ConflictException('La solicitud no esta pendiente.');
      }
      if (intercambio.articulo.estado !== EstadoArticulo.DISPONIBLE) {
        throw new ArticuloYaReservadoException();
      }
      intercambio.articulo.estado = EstadoArticulo.RESERVADO;
      await queryRunner.manager.save(intercambio.articulo);
      intercambio.estado = EstadoIntercambio.ACEPTADO;
      await queryRunner.manager.save(intercambio);
      await queryRunner.manager
        .createQueryBuilder()
        .update(Intercambio)
        .set({ estado: EstadoIntercambio.RECHAZADO })
        .where('articulo_id = :articuloId', { articuloId: intercambio.articulo.id })
        .andWhere('id != :intercambioId', { intercambioId })
        .andWhere('estado = :pendiente', { pendiente: EstadoIntercambio.PENDIENTE })
        .execute();
      await queryRunner.commitTransaction();
      this.notificarCambioEstado(intercambio);
      const correoEnviado = await this.notificaciones.enviarIntercambioAceptado(
        intercambio.proponente.correo,
        intercambio.proponente.nombre,
        intercambio.articulo.titulo,
        intercambio.articulo.barrio,
        intercambio.id,
      );
      try {
        this.tiempoReal?.notificarResultadoCorreo?.(
          intercambio.proponente.id,
          'intercambio_aceptado',
          intercambio.id,
          correoEnviado,
        );
      } catch {
        this.logger.warn(
          `El intercambio ${intercambio.id} quedó aceptado, pero no se pudo notificar el resultado del correo en tiempo real.`,
        );
      }
      return intercambio;
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  async completar(intercambioId: number, duenoId: number) {
    const queryRunner = await this.iniciarQueryRunner();
    try {
      const intercambio = await queryRunner.manager
        .getRepository(Intercambio)
        .createQueryBuilder('intercambio')
        .leftJoinAndSelect('intercambio.articulo', 'articulo')
        .leftJoinAndSelect('articulo.usuario', 'dueno')
        .leftJoinAndSelect('intercambio.proponente', 'proponente')
        .where('intercambio.id = :intercambioId', { intercambioId })
        .setLock('pessimistic_write')
        .getOne();
      if (!intercambio) throw new NotFoundException('La solicitud no existe.');
      if (!intercambio.articulo || intercambio.articulo.usuario.id !== duenoId) {
        throw new ForbiddenException('Solo el dueno puede completar el intercambio.');
      }
      if (intercambio.estado !== EstadoIntercambio.ACEPTADO) {
        throw new ConflictException('El intercambio debe estar aceptado.');
      }
      intercambio.estado = EstadoIntercambio.COMPLETADO;
      intercambio.articulo.estado = EstadoArticulo.INTERCAMBIADO;
      await queryRunner.manager.save(intercambio.articulo);
      await queryRunner.manager.save(intercambio);

      for (const usuario of [intercambio.proponente, intercambio.articulo.usuario]) {
        await queryRunner.manager
          .createQueryBuilder()
          .update('perfiles_usuario')
          .set({
            intercambios_exitosos: () => 'COALESCE(intercambios_exitosos, 0) + 1',
            puntaje_confianza: () => 'COALESCE(puntaje_confianza, 0) + 10',
          })
          .where('usuario_id = :usuarioId', { usuarioId: usuario.id })
          .execute();
      }
      await queryRunner.commitTransaction();
      this.notificarCambioEstado(intercambio);
      return intercambio;
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  async cancelar(intercambioId: number, usuarioId: number) {
    const queryRunner = await this.iniciarQueryRunner();
    try {
      const intercambio = await queryRunner.manager
        .getRepository(Intercambio)
        .createQueryBuilder('intercambio')
        .leftJoinAndSelect('intercambio.articulo', 'articulo')
        .leftJoinAndSelect('articulo.usuario', 'dueno')
        .leftJoinAndSelect('intercambio.proponente', 'proponente')
        .where('intercambio.id = :intercambioId', { intercambioId })
        .setLock('pessimistic_write')
        .getOne();
      if (!intercambio) throw new NotFoundException('La solicitud no existe.');
      const participa =
        intercambio.proponente.id === usuarioId ||
        (intercambio.articulo && intercambio.articulo.usuario.id === usuarioId);
      if (!participa) {
        throw new ForbiddenException('No participas en este intercambio.');
      }
      if (intercambio.estado === EstadoIntercambio.CANCELADO) {
        await queryRunner.commitTransaction();
        return intercambio;
      }
      if (intercambio.estado === EstadoIntercambio.COMPLETADO) {
        throw new ConflictException('No se puede cancelar un intercambio completado.');
      }
      if (intercambio.estado === EstadoIntercambio.ACEPTADO && intercambio.articulo) {
        intercambio.articulo.estado = EstadoArticulo.DISPONIBLE;
        await queryRunner.manager.save(intercambio.articulo);
      }
      intercambio.estado = EstadoIntercambio.CANCELADO;
      await queryRunner.manager.save(intercambio);
      await queryRunner.commitTransaction();
      this.notificarCambioEstado(intercambio);
      return intercambio;
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  async obtenerMensajes(intercambioId: number, usuarioId: number) {
    if (!(await this.repositorio.participa(intercambioId, usuarioId))) {
      throw new ForbiddenException('No participas en este intercambio.');
    }
    return this.repositorio.mensajes(intercambioId);
  }
}

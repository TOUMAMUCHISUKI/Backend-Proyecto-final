import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  Optional,
  forwardRef,
} from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, FindOptionsWhere, Like, Repository } from 'typeorm';
import { RolUsuario } from '../../comun/enumeraciones/rol-usuario.enum';
import { EstadoDonacion } from '../../comun/enumeraciones/estado-donacion.enum';
import { CapacidadAcopioExcedidaException } from '../../comun/excepciones/capacidad-acopio-excedida.exception';
import { NotificacionesService } from '../notificaciones/notificaciones.service';
import { Usuario } from '../usuarios/entidades/usuario.entity';
import { Acopio } from './entidades/acopio.entity';
import { Donacion } from './entidades/donacion.entity';
import { ActualizarPuntoAcopioDto } from './dtos/actualizar-punto-acopio.dto';
import { CrearPuntoAcopioDto } from './dtos/crear-punto-acopio.dto';
import { FiltrarPuntosAcopioDto } from './dtos/filtrar-puntos-acopio.dto';
import { RegistrarAporteDto } from './dtos/registrar-aporte.dto';
import { TiempoRealGateway } from '../tiempo-real/tiempo-real.gateway';

interface UsuarioAutenticado {
  id: number;
  rol: RolUsuario;
}

const MAX_KILOGRAMOS_EN_CENTIMOS = 9_999_999_999;

function convertirACentimos(valor: string | number | null): number | null {
  if (valor === null) return null;
  const coincidencia = String(valor).match(/^(\d+)(?:\.(\d{1,2}))?$/);
  if (!coincidencia) {
    throw new ConflictException('El valor almacenado en kilogramos no es válido.');
  }
  return (
    Number(coincidencia[1]) * 100 +
    Number((coincidencia[2] ?? '').padEnd(2, '0'))
  );
}

function desdeCentimos(valor: number): string {
  return `${Math.floor(valor / 100)}.${String(valor % 100).padStart(2, '0')}`;
}

@Injectable()
export class AcopiosService {
  private readonly logger = new Logger(AcopiosService.name);

  constructor(
    @InjectRepository(Acopio)
    private readonly acopios: Pick<
      Repository<Acopio>,
      'findAndCount' | 'create' | 'save'
    >,
    @InjectDataSource()
    private readonly dataSource: DataSource,
    @Inject(NotificacionesService)
    private readonly notificaciones: Pick<
      NotificacionesService,
      'enviarComprobanteAcopio'
    >,
    @Optional()
    @Inject(forwardRef(() => TiempoRealGateway))
    private readonly tiempoReal?: Pick<
      TiempoRealGateway,
      | 'difundirNuevaJornadaAcopio'
      | 'difundirActualizacionAcopio'
      | 'notificarResultadoCorreo'
    >,
  ) {}

  async listarPuntos(filtros: FiltrarPuntosAcopioDto) {
    const pagina = filtros.pagina ?? 1;
    const limite = filtros.limite ?? 10;
    const where: FindOptionsWhere<Acopio> = {};

    if (filtros.barrio?.trim()) {
      where.barrio = Like<string>(`%${filtros.barrio.trim()}%`);
    }
    if (typeof filtros.activo === 'boolean') {
      where.activo = filtros.activo;
    }

    const [puntos, total] = await this.acopios.findAndCount({
      where,
      skip: (pagina - 1) * limite,
      take: limite,
      order: { nombre: 'ASC', id: 'ASC' },
    });
    const paginas = Math.ceil(total / limite);
    const enlacePagina = (numero: number) => {
      const parametros = new URLSearchParams({
        pagina: String(numero),
        limite: String(limite),
      });
      if (filtros.barrio?.trim()) {
        parametros.set('barrio', filtros.barrio.trim());
      }
      if (typeof filtros.activo === 'boolean') {
        parametros.set('activo', String(filtros.activo));
      }
      return `/api/v1/acopios/puntos?${parametros.toString()}`;
    };

    return {
      datos: puntos.map((punto) => {
        const capacidadCentimos = convertirACentimos(
          punto.capacidadMaximaKg,
        );
        const acumuladoCentimos = convertirACentimos(punto.acumuladoKg);
        const porcentajeOcupacion =
          capacidadCentimos !== null &&
          capacidadCentimos > 0 &&
          acumuladoCentimos !== null
            ? Number(
                ((acumuladoCentimos / capacidadCentimos) * 100).toFixed(2),
              )
            : null;

        return {
          id: punto.id,
          nombre: punto.nombre,
          descripcion: punto.descripcion,
          barrio: punto.barrio,
          direccionReferencia: punto.direccion,
          tipoMaterial: punto.tipoMaterial,
          activo: punto.activo,
          capacidadMaximaKg:
            capacidadCentimos === null ? null : capacidadCentimos / 100,
          kilogramosAcumulados:
            acumuladoCentimos === null ? null : acumuladoCentimos / 100,
          porcentajeOcupacion,
        };
      }),
      paginacion: {
        pagina,
        limite,
        total,
        paginas,
        siguiente: pagina < paginas ? pagina + 1 : null,
        anterior: pagina > 1 && paginas > 0 ? pagina - 1 : null,
      },
      limitaciones: puntos.some(
        (punto) =>
          punto.capacidadMaximaKg === null || punto.acumuladoKg === null,
      )
        ? [
            'Los puntos históricos requieren revisión de capacidad y acumulado; no se asignaron valores inferidos.',
          ]
        : [],
      _enlaces: {
        self: { href: enlacePagina(pagina), method: 'GET' },
        ...(pagina < paginas
          ? {
              next: {
                href: enlacePagina(pagina + 1),
                method: 'GET',
              },
            }
          : {}),
        ...(pagina > 1 && paginas > 0
          ? {
              previous: {
                href: enlacePagina(pagina - 1),
                method: 'GET',
              },
            }
          : {}),
      },
    };
  }

  async crearPunto(gestorId: number, dto: CrearPuntoAcopioDto) {
    const capacidadCentimos = convertirACentimos(dto.capacidadMaximaKg);
    if (
      capacidadCentimos === null ||
      capacidadCentimos < 100 ||
      capacidadCentimos > MAX_KILOGRAMOS_EN_CENTIMOS
    ) {
      throw new BadRequestException(
        'La capacidad debe estar entre 1 y 99999999.99 kg, con hasta dos decimales.',
      );
    }

    const punto = this.acopios.create({
      nombre: dto.nombre,
      descripcion: dto.descripcion ?? null,
      barrio: dto.barrio,
      direccion: dto.direccionReferencia,
      tipoMaterial: dto.tipoMaterial,
      capacidadMaximaKg: desdeCentimos(capacidadCentimos),
      acumuladoKg: '0.00',
      activo: true,
      gestor: { id: gestorId } as Usuario,
    });

    const creado = await this.acopios.save(punto);
    try {
      this.tiempoReal?.difundirNuevaJornadaAcopio(creado);
    } catch {
      this.logger.warn(
        `No fue posible difundir la creación del punto de acopio ${creado.id}.`,
      );
    }
    return creado;
  }

  async actualizarPunto(
    id: number,
    usuario: UsuarioAutenticado,
    dto: ActualizarPuntoAcopioDto,
  ) {
    const queryRunner = this.dataSource.createQueryRunner();
    try {
      await queryRunner.connect();
      await queryRunner.startTransaction();
      const punto = await queryRunner.manager
        .getRepository(Acopio)
        .createQueryBuilder('acopio')
        .leftJoinAndSelect('acopio.gestor', 'gestor')
        .where('acopio.id = :id', { id })
        .setLock('pessimistic_write')
        .getOne();

      if (!punto) {
        throw new NotFoundException('El punto de acopio no existe.');
      }
      const esAdministrador = usuario.rol === RolUsuario.ADMINISTRADOR;
      const esGestorPropietario =
        usuario.rol === RolUsuario.GESTOR_ACOPIO &&
        punto.gestor?.id === usuario.id;
      if (!esAdministrador && !esGestorPropietario) {
        throw new ForbiddenException(
          'Solo el administrador o el gestor propietario puede actualizar este punto.',
        );
      }

      if (dto.capacidadMaximaKg !== undefined) {
        const capacidadNueva = convertirACentimos(dto.capacidadMaximaKg);
        const acumulado = convertirACentimos(punto.acumuladoKg);
        if (acumulado === null) {
          throw new ConflictException(
            'No se puede cambiar la capacidad hasta revisar los datos históricos del punto.',
          );
        }
        if (
          capacidadNueva === null ||
          capacidadNueva < 100 ||
          capacidadNueva > MAX_KILOGRAMOS_EN_CENTIMOS
        ) {
          throw new BadRequestException(
            'La capacidad debe estar entre 1 y 99999999.99 kg.',
          );
        }
        if (capacidadNueva < acumulado) {
          throw new ConflictException(
            `La capacidad no puede ser menor al acumulado actual de ${acumulado / 100} kg.`,
          );
        }
        punto.capacidadMaximaKg = desdeCentimos(capacidadNueva);
      }
      if (dto.nombre !== undefined) punto.nombre = dto.nombre;
      if (dto.descripcion !== undefined) {
        punto.descripcion = dto.descripcion;
      }
      if (dto.barrio !== undefined) punto.barrio = dto.barrio;
      if (dto.direccionReferencia !== undefined) {
        punto.direccion = dto.direccionReferencia;
      }
      if (dto.tipoMaterial !== undefined) {
        punto.tipoMaterial = dto.tipoMaterial;
      }
      if (dto.activo !== undefined) punto.activo = dto.activo;

      await queryRunner.manager.save(Acopio, punto);
      await queryRunner.commitTransaction();
      return punto;
    } catch (error) {
      if (queryRunner.isTransactionActive) {
        await queryRunner.rollbackTransaction();
      }
      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  async registrarAporte(
    puntoId: number,
    vecinoId: number,
    dto: RegistrarAporteDto,
  ) {
    const queryRunner = this.dataSource.createQueryRunner();
    let punto: Acopio;
    let aporte: Donacion;

    try {
      await queryRunner.connect();
      await queryRunner.startTransaction();
      const encontrado = await queryRunner.manager
        .getRepository(Acopio)
        .createQueryBuilder('acopio')
        .where('acopio.id = :puntoId', { puntoId })
        .setLock('pessimistic_write')
        .getOne();

      if (!encontrado) {
        throw new NotFoundException('El punto de acopio no existe.');
      }
      if (!encontrado.activo) {
        throw new ConflictException('La jornada de acopio está cerrada.');
      }

      const capacidad = convertirACentimos(encontrado.capacidadMaximaKg);
      const acumulado = convertirACentimos(encontrado.acumuladoKg);
      const aporteCentimos = convertirACentimos(dto.cantidadKg);
      if (capacidad === null || acumulado === null) {
        throw new ConflictException(
          'El punto histórico requiere revisión de capacidad y acumulado antes de recibir aportes.',
        );
      }
      if (
        aporteCentimos === null ||
        aporteCentimos < 10 ||
        aporteCentimos > MAX_KILOGRAMOS_EN_CENTIMOS
      ) {
        throw new BadRequestException(
          'El aporte debe estar entre 0.10 y 99999999.99 kg.',
        );
      }

      const nuevoAcumulado = acumulado + aporteCentimos;
      const disponible = capacidad - acumulado;
      if (nuevoAcumulado > capacidad) {
        throw new CapacidadAcopioExcedidaException(
          disponible / 100,
          aporteCentimos / 100,
        );
      }

      punto = encontrado;
      punto.acumuladoKg = desdeCentimos(nuevoAcumulado);
      const donaciones = queryRunner.manager.getRepository(Donacion);
      aporte = donaciones.create({
        descripcion: dto.descripcion,
        cantidadKg: desdeCentimos(aporteCentimos),
        estado: EstadoDonacion.RECIBIDA,
        recibidaEn: new Date(),
        usuario: { id: vecinoId } as Usuario,
        acopio: punto,
      });
      await donaciones.save(aporte);
      await queryRunner.manager.save(Acopio, punto);
      await queryRunner.commitTransaction();
    } catch (error) {
      if (queryRunner.isTransactionActive) {
        await queryRunner.rollbackTransaction();
      }
      throw error;
    } finally {
      await queryRunner.release();
    }

    try {
      const capacidadKg = Number(punto.capacidadMaximaKg);
      const acumuladoKg = Number(punto.acumuladoKg);
      this.tiempoReal?.difundirActualizacionAcopio({
        puntoId: punto.id,
        kilogramosAcumulados: acumuladoKg,
        porcentajeOcupacion: Number(
          ((acumuladoKg / capacidadKg) * 100).toFixed(2),
        ),
      });
    } catch {
      this.logger.warn(
        `El aporte ${aporte.id} quedó confirmado, pero no se pudo difundir la actualización del punto ${punto.id}.`,
      );
    }

    let comprobanteEnviado = true;
    try {
      const vecino = await this.dataSource
        .getRepository(Usuario)
        .findOne({ where: { id: vecinoId } });
      if (!vecino) {
        throw new Error('No se encontró el vecino para el comprobante.');
      }
      const enviado = await this.notificaciones.enviarComprobanteAcopio(
        vecino.correo,
        vecino.nombre,
        punto.nombre,
        punto.barrio,
        Number(aporte.cantidadKg),
        aporte.descripcion,
      );
      if (!enviado) {
        throw new Error('El servicio de correo no confirmó el envío.');
      }
    } catch {
      comprobanteEnviado = false;
      this.logger.warn(
        `El aporte ${aporte.id} ya fue confirmado; no se pudo enviar su comprobante. No debe repetirse el aporte.`,
      );
    }
    try {
      this.tiempoReal?.notificarResultadoCorreo?.(
        vecinoId,
        'comprobante_acopio',
        punto.id,
        comprobanteEnviado,
      );
    } catch {
      this.logger.warn(
        `El aporte ${aporte.id} quedó confirmado, pero no se pudo notificar el resultado del correo en tiempo real.`,
      );
    }
    return {
      ...aporte,
      comprobanteEnviado,
      ...(comprobanteEnviado
        ? {}
        : {
            aviso:
              'El aporte quedó registrado, pero el comprobante no pudo enviarse. No repita el aporte.',
          }),
    };
  }
}

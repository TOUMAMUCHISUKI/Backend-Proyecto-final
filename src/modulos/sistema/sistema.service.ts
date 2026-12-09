import { Injectable, Logger } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import * as os from 'node:os';
import { DataSource } from 'typeorm';
import { EstadoArticulo } from '../../comun/enumeraciones/estado-articulo.enum';
import { EstadoIntercambio } from '../../comun/enumeraciones/estado-intercambio.enum';
import { EstadoDonacion } from '../../comun/enumeraciones/estado-donacion.enum';
import { Articulo } from '../articulos/entidades/articulo.entity';
import { Donacion } from '../acopios/entidades/donacion.entity';
import { Intercambio } from '../intercambios/entidades/intercambio.entity';
import { Usuario } from '../usuarios/entidades/usuario.entity';

interface ConteoRaw {
  total: string | number | null;
}

interface ConteoBarrioRaw {
  barrio: string | null;
  total: string | number | null;
}

interface KilogramosRaw {
  total: string | number | null;
  registrosConKg: string | number | null;
  registrosSinKg: string | number | null;
}

interface KilogramosBarrioRaw {
  barrio: string | null;
  kilogramos: string | number | null;
  registrosConKg: string | number | null;
  registrosSinKg: string | number | null;
}

@Injectable()
export class SistemaService {
  private readonly logger = new Logger(SistemaService.name);

  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  async obtenerSalud() {
    let estadoBaseDatos: 'conectada' | 'desconectada' = 'conectada';

    try {
      const resultado = (await this.dataSource.query(
        'SELECT 1 AS resultado',
      )) as Array<{ resultado?: number | string }>;
      if (!Array.isArray(resultado) || Number(resultado[0]?.resultado) !== 1) {
        throw new Error('La consulta de comprobación no devolvió el resultado esperado.');
      }
    } catch {
      estadoBaseDatos = 'desconectada';
      this.logger.warn('No fue posible verificar la conexión a la base de datos.');
    }

    return {
      hostname: os.hostname(),
      plataforma: os.platform(),
      cpus: os.cpus().length,
      memoriaLibreGb: this.bytesAGigabytes(os.freemem()),
      memoriaTotalGb: this.bytesAGigabytes(os.totalmem()),
      cargaPromedio: os.loadavg(),
      tiempoActivoSegundos: os.uptime(),
      versionNode: process.version,
      estadoBaseDatos,
    };
  }

  async obtenerEstadisticasMocoa() {
    const usuariosActivos = this.dataSource
      .getRepository(Usuario)
      .createQueryBuilder('usuario')
      .select('COUNT(usuario.id)', 'total')
      .where('usuario.activo = :activo', { activo: true })
      .getRawOne<ConteoRaw>();

    const articulosDisponibles = this.dataSource
      .getRepository(Articulo)
      .createQueryBuilder('articulo')
      .select('COUNT(articulo.id)', 'total')
      .where('articulo.estado = :estado', {
        estado: EstadoArticulo.DISPONIBLE,
      })
      .andWhere('articulo.eliminadoEn IS NULL')
      .getRawOne<ConteoRaw>();

    const intercambiosCompletados = this.dataSource
      .getRepository(Intercambio)
      .createQueryBuilder('intercambio')
      .select('COUNT(intercambio.id)', 'total')
      .where('intercambio.estado = :estado', {
        estado: EstadoIntercambio.COMPLETADO,
      })
      .getRawOne<ConteoRaw>();

    const articulosPorBarrio = this.dataSource
      .getRepository(Articulo)
      .createQueryBuilder('articulo')
      .select('articulo.barrio', 'barrio')
      .addSelect('COUNT(articulo.id)', 'total')
      .where('articulo.eliminadoEn IS NULL')
      .groupBy('articulo.barrio')
      .getRawMany<ConteoBarrioRaw>();

    const intercambiosPorBarrio = this.dataSource
      .getRepository(Intercambio)
      .createQueryBuilder('intercambio')
      .leftJoin('intercambio.proponente', 'proponente')
      .select('proponente.barrio', 'barrio')
      .addSelect('COUNT(intercambio.id)', 'total')
      .where('intercambio.estado = :estado', {
        estado: EstadoIntercambio.COMPLETADO,
      })
      .groupBy('proponente.barrio')
      .getRawMany<ConteoBarrioRaw>();

    const kilogramosTotales = this.dataSource
      .getRepository(Donacion)
      .createQueryBuilder('donacion')
      .select('COALESCE(SUM(donacion.cantidadKg), 0)', 'total')
      .addSelect('COUNT(donacion.cantidadKg)', 'registrosConKg')
      .addSelect(
        'SUM(CASE WHEN donacion.cantidadKg IS NULL THEN 1 ELSE 0 END)',
        'registrosSinKg',
      )
      .where('donacion.estado = :estado', {
        estado: EstadoDonacion.RECIBIDA,
      })
      .getRawOne<KilogramosRaw>();

    const kilogramosPorBarrio = this.dataSource
      .getRepository(Donacion)
      .createQueryBuilder('donacion')
      .innerJoin('donacion.acopio', 'acopio')
      .select('acopio.barrio', 'barrio')
      .addSelect('COALESCE(SUM(donacion.cantidadKg), 0)', 'kilogramos')
      .addSelect('COUNT(donacion.cantidadKg)', 'registrosConKg')
      .addSelect(
        'SUM(CASE WHEN donacion.cantidadKg IS NULL THEN 1 ELSE 0 END)',
        'registrosSinKg',
      )
      .where('donacion.estado = :estado', {
        estado: EstadoDonacion.RECIBIDA,
      })
      .groupBy('acopio.barrio')
      .getRawMany<KilogramosBarrioRaw>();

    const [
      usuarios,
      articulos,
      intercambios,
      barriosArticulos,
      barriosIntercambios,
      kilos,
      barriosKilos,
    ] = await Promise.all([
      usuariosActivos,
      articulosDisponibles,
      intercambiosCompletados,
      articulosPorBarrio,
      intercambiosPorBarrio,
      kilogramosTotales,
      kilogramosPorBarrio,
    ]);

    const barrios = new Map<
      string,
      {
        articulosPublicados: number;
        intercambiosCompletados: number;
        kilogramosAcopiados: number;
        aportesConKg: number;
        aportesSinKg: number;
      }
    >();
    const asegurarBarrio = (barrio: string) => {
      const conteo = barrios.get(barrio) ?? {
        articulosPublicados: 0,
        intercambiosCompletados: 0,
        kilogramosAcopiados: 0,
        aportesConKg: 0,
        aportesSinKg: 0,
      };
      barrios.set(barrio, conteo);
      return conteo;
    };

    for (const resultado of barriosArticulos) {
      if (resultado.barrio) {
        asegurarBarrio(resultado.barrio).articulosPublicados = Number(
          resultado.total ?? 0,
        );
      }
    }
    for (const resultado of barriosIntercambios) {
      if (resultado.barrio) {
        asegurarBarrio(resultado.barrio).intercambiosCompletados = Number(
          resultado.total ?? 0,
        );
      }
    }
    for (const resultado of barriosKilos) {
      if (resultado.barrio) {
        const conteo = asegurarBarrio(resultado.barrio);
        conteo.kilogramosAcopiados = Number(resultado.kilogramos ?? 0);
        conteo.aportesConKg = Number(resultado.registrosConKg ?? 0);
        conteo.aportesSinKg = Number(resultado.registrosSinKg ?? 0);
      }
    }

    return {
      resumen: {
        totalUsuariosActivos: Number(usuarios?.total ?? 0),
        totalArticulosDisponibles: Number(articulos?.total ?? 0),
        totalIntercambiosCompletados: Number(intercambios?.total ?? 0),
        kilogramosTotalesAcopiados: Number(kilos?.total ?? 0),
        aportesRecibidosConKg: Number(kilos?.registrosConKg ?? 0),
        aportesRecibidosSinKg: Number(kilos?.registrosSinKg ?? 0),
      },
      rankingPorBarrio: [...barrios.entries()]
        .map(([barrio, conteos]) => ({
          barrio,
          ...conteos,
        }))
        .sort((a, b) => a.barrio.localeCompare(b.barrio, 'es')),
      limitaciones: [
        'Los kilogramos incluyen únicamente donaciones recibidas con cantidad_kg explícita; las cantidades históricas sin unidad permanecen desconocidas.',
        'Los intercambios se agrupan por el barrio del proponente, ya que el modelo no define un barrio para el intercambio.',
      ],
    };
  }

  obtenerCatalogoTiempoReal() {
    return {
      namespace: '/tiempo-real',
      autenticacion: {
        obligatoria: true,
        metodos: [
          {
            metodo: 'handshake.auth.token',
            descripcion: 'Método principal para enviar el JWT durante el handshake.',
          },
          {
            metodo: 'Authorization: Bearer <token>',
            descripcion: 'Alternativa mediante encabezado de autorización.',
          },
          {
            metodo: 'handshake.query.token',
            descripcion:
              'Fallback previsto; debe evitarse cuando sea posible porque el token puede quedar expuesto en registros y URLs.',
          },
        ],
      },
      salas: [
        {
          nombre: 'intercambio:{id}',
          descripcion: 'Sala de un intercambio, restringida a sus participantes.',
          ejemplo: 'intercambio:1',
        },
        {
          nombre: 'usuario:{id}',
          descripcion:
            'Sala privada asignada automáticamente al JWT autenticado para notificaciones de su propia cuenta.',
          ejemplo: 'usuario:2',
        },
        {
          nombre: 'barrio:{slug}',
          descripcion: 'Sala agrupada por el slug normalizado del barrio.',
          ejemplo: 'barrio:olimpico',
        },
      ],
      eventos: {
        clienteHaciaServidor: [
          {
            nombre: 'unirse_sala_intercambio',
            descripcion: 'Solicita unirse a la sala de un intercambio autorizado.',
            payloadEjemplo: { intercambioId: 1 },
          },
          {
            nombre: 'unirse_sala_barrio',
            descripcion: 'Solicita unirse a la sala de un barrio normalizado.',
            payloadEjemplo: { barrio: 'Olimpico' },
          },
          {
            nombre: 'enviar_mensaje',
            descripcion:
              'Solicita enviar un mensaje al intercambio; máximo 500 caracteres.',
            payloadEjemplo: {
              intercambioId: 1,
              contenido: 'Hola, podemos coordinar el intercambio',
            },
            maximoCaracteresContenido: 500,
          },
        ],
        servidorHaciaCliente: [
          {
            nombre: 'conexion_lista',
            descripcion: 'Confirma la autenticación y conexión del usuario.',
            payloadEjemplo: {
              usuario: { id: 1, nombre: 'Vecino' },
              mensaje: 'Conexión autenticada',
              marcaTiempo: '2026-01-01T12:00:00.000Z',
            },
          },
          {
            nombre: 'error_autenticacion',
            descripcion: 'Rechaza un token inexistente o inválido.',
            payloadEjemplo: { codigo: 'TOKEN_INVALIDO', mensaje: 'Autenticación rechazada' },
          },
          {
            nombre: 'error_sala',
            descripcion: 'Rechaza una solicitud de sala sin permisos.',
            payloadEjemplo: { sala: 'intercambio:1', mensaje: 'Permiso denegado' },
          },
          {
            nombre: 'error_mensaje',
            descripcion:
              'Informa mensajes inválidos o errores al persistir un mensaje de chat.',
            payloadEjemplo: {
              codigo: 'MENSAJE_INVALIDO',
              mensaje: 'El mensaje debe tener entre 1 y 500 caracteres.',
            },
          },
          {
            nombre: 'nuevo_mensaje',
            descripcion: 'Publica un mensaje persistido en la sala autorizada.',
            payloadEjemplo: {
              mensajeId: 5,
              intercambioId: 1,
              usuarioId: 2,
              nombre: 'Vecino',
              contenido: 'Hola',
              marcaTiempo: '2026-01-01T12:00:00.000Z',
            },
          },
          {
            nombre: 'notificacion_correo',
            descripcion:
              'Informa únicamente al destinatario conectado si se envió un correo relacionado con su intercambio o aporte. No incluye el contenido ni la dirección del correo.',
            payloadEjemplo: {
              tipo: 'solicitud_intercambio',
              referenciaId: 7,
              enviado: true,
              marcaTiempo: '2026-01-01T12:00:00.000Z',
            },
          },
          {
            nombre: 'nuevo_articulo_barrio',
            descripcion: 'Notifica un artículo publicado en el barrio.',
            payloadEjemplo: {
              articuloId: 3,
              titulo: 'Canasta',
              barrio: 'Olimpico',
            },
          },
          {
            nombre: 'estado_intercambio_actualizado',
            descripcion: 'Notifica un cambio de estado del intercambio.',
            payloadEjemplo: {
              intercambioId: 1,
              estado: 'completado',
              marcaTiempo: '2026-01-01T12:00:00.000Z',
            },
          },
          {
            nombre: 'nueva_jornada_acopio',
            descripcion: 'Broadcast global al crear un punto de acopio.',
            payloadEjemplo: {
              puntoId: 4,
              nombre: 'Punto barrial',
              barrio: 'Olimpico',
            },
          },
          {
            nombre: 'acopio_actualizado',
            descripcion: 'Broadcast global después de registrar un aporte.',
            payloadEjemplo: {
              puntoId: 4,
              kilogramosAcumulados: 12.5,
              porcentajeOcupacion: 25,
            },
          },
        ],
      },
      consola: {
        url: '/consola-ws.html',
        estado: 'implementada',
        verificacionHttp: 'aprobada_en_test_local',
      },
      gateway: {
        namespace: '/tiempo-real',
        estado: 'implementado',
        verificacionIntegracion: 'aprobada_en_test_local',
      },
      estadoImplementacion:
        'El gateway JWT, las salas, el chat persistente, los eventos REST y la consola están implementados. Las verificaciones HTTP y WebSocket se aprobaron en la instancia local aislada ecotrueque_test; esto no acredita Railway ni producción.',
    };
  }

  private bytesAGigabytes(bytes: number): number {
    return Number((bytes / 1024 ** 3).toFixed(2));
  }
}

import * as os from 'node:os';
import { DataSource } from 'typeorm';
import { EstadoArticulo } from '../../comun/enumeraciones/estado-articulo.enum';
import { EstadoDonacion } from '../../comun/enumeraciones/estado-donacion.enum';
import { EstadoIntercambio } from '../../comun/enumeraciones/estado-intercambio.enum';
import { Articulo } from '../articulos/entidades/articulo.entity';
import { Donacion } from '../acopios/entidades/donacion.entity';
import { Intercambio } from '../intercambios/entidades/intercambio.entity';
import { Usuario } from '../usuarios/entidades/usuario.entity';
import { SistemaService } from './sistema.service';

describe('SistemaService', () => {
  let dataSource: DataSource;
  let servicio: SistemaService;

  beforeEach(() => {
    dataSource = {
      query: jest.fn(),
      getRepository: jest.fn(),
    } as unknown as DataSource;
    servicio = new SistemaService(dataSource);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('ejecuta SELECT 1 y devuelve métricas reales del sistema', async () => {
    jest.spyOn(dataSource, 'query').mockResolvedValue([{ resultado: 1 }]);
    jest.spyOn(os, 'hostname').mockReturnValue('host-prueba');
    jest.spyOn(os, 'platform').mockReturnValue('linux');
    jest.spyOn(os, 'cpus').mockReturnValue([
      {
        model: 'cpu',
        speed: 1000,
        times: { user: 1, nice: 0, sys: 0, idle: 0, irq: 0 },
      },
    ]);
    jest.spyOn(os, 'freemem').mockReturnValue(2 * 1024 ** 3);
    jest.spyOn(os, 'totalmem').mockReturnValue(8 * 1024 ** 3);
    jest.spyOn(os, 'loadavg').mockReturnValue([0.1, 0.2, 0.3]);
    jest.spyOn(os, 'uptime').mockReturnValue(123);

    const resultado = await servicio.obtenerSalud();

    expect(dataSource.query).toHaveBeenCalledWith('SELECT 1 AS resultado');
    expect(resultado).toMatchObject({
      hostname: 'host-prueba',
      plataforma: 'linux',
      cpus: 1,
      memoriaLibreGb: 2,
      memoriaTotalGb: 8,
      cargaPromedio: [0.1, 0.2, 0.3],
      tiempoActivoSegundos: 123,
      estadoBaseDatos: 'conectada',
    });
    expect(resultado.versionNode).toBe(process.version);
  });

  it('informa la base de datos desconectada si SELECT 1 falla', async () => {
    jest.spyOn(dataSource, 'query').mockRejectedValue(new Error('sin conexión'));

    const resultado = await servicio.obtenerSalud();

    expect(resultado.estadoBaseDatos).toBe('desconectada');
  });

  it('documenta implementacion y alcance de verificacion local del contrato WebSocket', () => {
    const catalogo = servicio.obtenerCatalogoTiempoReal();

    expect(catalogo.namespace).toBe('/tiempo-real');
    expect(catalogo.autenticacion).toMatchObject({ obligatoria: true });
    expect(catalogo.salas).toHaveLength(2);
    expect(catalogo.eventos.clienteHaciaServidor).toHaveLength(3);
    expect(catalogo.eventos.servidorHaciaCliente).toHaveLength(9);
    expect(
      catalogo.eventos.servidorHaciaCliente.map((evento) => evento.nombre),
    ).toContain('error_mensaje');
    expect(catalogo.consola).toMatchObject({
      url: '/consola-ws.html',
      estado: 'implementada',
      verificacionHttp: 'aprobada_en_test_local',
    });
    expect(catalogo.gateway).toMatchObject({
      namespace: '/tiempo-real',
      estado: 'implementado',
      verificacionIntegracion: 'aprobada_en_test_local',
    });
    expect(catalogo.estadoImplementacion).toContain('ecotrueque_test');
    expect(catalogo.estadoImplementacion).toContain(
      'no acredita Railway ni producción',
    );
  });

  it('agrega consultas QueryBuilder por categoría sin duplicar filas por joins múltiples', async () => {
    const consulta = (rawOne: unknown, rawMany: unknown[] = []) => {
      const builder = {
        select: jest.fn().mockReturnThis(),
        addSelect: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        leftJoin: jest.fn().mockReturnThis(),
        innerJoin: jest.fn().mockReturnThis(),
        groupBy: jest.fn().mockReturnThis(),
        getRawOne: jest.fn().mockResolvedValue(rawOne),
        getRawMany: jest.fn().mockResolvedValue(rawMany),
      };
      return builder;
    };
    const usuariosQuery = consulta({ total: '7' });
    const articulosTotalQuery = consulta({ total: '5' });
    const intercambiosTotalQuery = consulta({ total: '2' });
    const articulosBarrioQuery = consulta(null, [
      { barrio: 'Centro', total: '3' },
      { barrio: 'Olimpico', total: '2' },
    ]);
    const intercambiosBarrioQuery = consulta(null, [
      { barrio: 'Centro', total: '2' },
    ]);
    const kilogramosTotalQuery = consulta({
      total: '12.5',
      registrosConKg: '4',
      registrosSinKg: '2',
    });
    const kilogramosBarrioQuery = consulta(null, [
      {
        barrio: 'Centro',
        kilogramos: '7.5',
        registrosConKg: '2',
        registrosSinKg: '1',
      },
      {
        barrio: 'San Miguel',
        kilogramos: '5',
        registrosConKg: '2',
        registrosSinKg: '1',
      },
    ]);
    const repositorios = new Map<unknown, { createQueryBuilder: jest.Mock }>([
      [Usuario, { createQueryBuilder: jest.fn(() => usuariosQuery) }],
      [
        Articulo,
        {
          createQueryBuilder: jest
            .fn()
            .mockReturnValueOnce(articulosTotalQuery)
            .mockReturnValueOnce(articulosBarrioQuery),
        },
      ],
      [
        Intercambio,
        {
          createQueryBuilder: jest
            .fn()
            .mockReturnValueOnce(intercambiosTotalQuery)
            .mockReturnValueOnce(intercambiosBarrioQuery),
        },
      ],
      [
        Donacion,
        {
          createQueryBuilder: jest
            .fn()
            .mockReturnValueOnce(kilogramosTotalQuery)
            .mockReturnValueOnce(kilogramosBarrioQuery),
        },
      ],
    ]);
    jest
      .spyOn(dataSource, 'getRepository')
      .mockImplementation((entidad) => repositorios.get(entidad) as never);

    const resultado = await servicio.obtenerEstadisticasMocoa();

    expect(resultado.resumen).toEqual({
      totalUsuariosActivos: 7,
      totalArticulosDisponibles: 5,
      totalIntercambiosCompletados: 2,
      kilogramosTotalesAcopiados: 12.5,
      aportesRecibidosConKg: 4,
      aportesRecibidosSinKg: 2,
    });
    expect(resultado.rankingPorBarrio).toEqual([
      {
        barrio: 'Centro',
        articulosPublicados: 3,
        intercambiosCompletados: 2,
        kilogramosAcopiados: 7.5,
        aportesConKg: 2,
        aportesSinKg: 1,
      },
      {
        barrio: 'Olimpico',
        articulosPublicados: 2,
        intercambiosCompletados: 0,
        kilogramosAcopiados: 0,
        aportesConKg: 0,
        aportesSinKg: 0,
      },
      {
        barrio: 'San Miguel',
        articulosPublicados: 0,
        intercambiosCompletados: 0,
        kilogramosAcopiados: 5,
        aportesConKg: 2,
        aportesSinKg: 1,
      },
    ]);
    expect(articulosBarrioQuery.groupBy).toHaveBeenCalledWith(
      'articulo.barrio',
    );
    expect(intercambiosBarrioQuery.groupBy).toHaveBeenCalledWith(
      'proponente.barrio',
    );
    expect(articulosBarrioQuery.addSelect).toHaveBeenCalledWith(
      'COUNT(articulo.id)',
      'total',
    );
    expect(intercambiosBarrioQuery.addSelect).toHaveBeenCalledWith(
      'COUNT(intercambio.id)',
      'total',
    );
    expect(kilogramosTotalQuery.where).toHaveBeenCalledWith(
      'donacion.estado = :estado',
      { estado: EstadoDonacion.RECIBIDA },
    );
    expect(kilogramosBarrioQuery.innerJoin).toHaveBeenCalledWith(
      'donacion.acopio',
      'acopio',
    );
    expect(kilogramosBarrioQuery.groupBy).toHaveBeenCalledWith(
      'acopio.barrio',
    );
    expect(EstadoArticulo.DISPONIBLE).toBeDefined();
    expect(EstadoIntercambio.COMPLETADO).toBeDefined();
  });
});

import {
  ConflictException,
  ForbiddenException,
  Logger,
} from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { DataSource, QueryRunner, Repository } from 'typeorm';
import { RolUsuario } from '../../comun/enumeraciones/rol-usuario.enum';
import { EstadoDonacion } from '../../comun/enumeraciones/estado-donacion.enum';
import { CapacidadAcopioExcedidaException } from '../../comun/excepciones/capacidad-acopio-excedida.exception';
import { NotificacionesService } from '../notificaciones/notificaciones.service';
import { TiempoRealGateway } from '../tiempo-real/tiempo-real.gateway';
import { Usuario } from '../usuarios/entidades/usuario.entity';
import { ActualizarPuntoAcopioDto } from './dtos/actualizar-punto-acopio.dto';
import { CrearPuntoAcopioDto } from './dtos/crear-punto-acopio.dto';
import { FiltrarPuntosAcopioDto } from './dtos/filtrar-puntos-acopio.dto';
import { RegistrarAporteDto } from './dtos/registrar-aporte.dto';
import { Acopio } from './entidades/acopio.entity';
import { Donacion } from './entidades/donacion.entity';
import { AcopiosService } from './acopios.service';

describe('AcopiosService', () => {
  let servicio: AcopiosService;
  let acopios: jest.Mocked<
    Pick<Repository<Acopio>, 'findAndCount' | 'create' | 'save'>
  >;
  let dataSource: DataSource;
  let notificaciones: jest.Mocked<
    Pick<NotificacionesService, 'enviarComprobanteAcopio'>
  >;
  let tiempoReal: jest.Mocked<
    Pick<
      TiempoRealGateway,
      | 'difundirNuevaJornadaAcopio'
      | 'difundirActualizacionAcopio'
      | 'notificarResultadoCorreo'
    >
  >;

  function crearPunto(
    valores: Partial<Acopio> = {},
  ): Acopio {
    return {
      id: 1,
      nombre: 'Punto Centro',
      descripcion: null,
      direccion: 'Parque principal',
      barrio: 'Centro',
      tipoMaterial: 'Plástico',
      capacidadMaximaKg: '20.00',
      acumuladoKg: '10.25',
      telefono: null,
      activo: true,
      gestor: { id: 5 } as Usuario,
      donaciones: [],
      creadoEn: new Date('2026-01-01T00:00:00.000Z'),
      actualizadoEn: new Date('2026-01-01T00:00:00.000Z'),
      ...valores,
    };
  }

  function crearQueryRunner(punto: Acopio | null) {
    const consultaAcopio = {
      leftJoinAndSelect: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      setLock: jest.fn().mockReturnThis(),
      getOne: jest.fn().mockResolvedValue(punto),
    };
    const repositorioAcopio = {
      createQueryBuilder: jest.fn(() => consultaAcopio),
    };
    const repositorioDonacion = {
      create: jest.fn((datos) => ({ ...datos, id: 9 })),
      save: jest.fn(async (aporte) => aporte),
    };
    const manager = {
      getRepository: jest.fn((entidad: unknown) =>
        entidad === Acopio ? repositorioAcopio : repositorioDonacion,
      ),
      save: jest.fn(async (_entidad: unknown, registro: unknown) => registro),
    };
    let runner: {
      manager: typeof manager;
      connect: jest.Mock;
      startTransaction: jest.Mock;
      commitTransaction: jest.Mock;
      rollbackTransaction: jest.Mock;
      release: jest.Mock;
      isTransactionActive: boolean;
    };
    runner = {
      manager,
      connect: jest.fn().mockResolvedValue(undefined),
      startTransaction: jest.fn().mockImplementation(async () => {
        runner.isTransactionActive = true;
      }),
      commitTransaction: jest.fn().mockImplementation(async () => {
        runner.isTransactionActive = false;
      }),
      rollbackTransaction: jest.fn().mockImplementation(async () => {
        runner.isTransactionActive = false;
      }),
      release: jest.fn().mockResolvedValue(undefined),
      isTransactionActive: false,
    };
    return {
      runner,
      consultaAcopio,
      repositorioDonacion,
      manager,
    };
  }

  beforeEach(() => {
    acopios = {
      findAndCount: jest.fn(),
      create: jest.fn(),
      save: jest.fn(),
    } as never;
    dataSource = {
      createQueryRunner: jest.fn(),
      getRepository: jest.fn(),
    } as unknown as DataSource;
    notificaciones = {
      enviarComprobanteAcopio: jest.fn().mockResolvedValue(true),
    };
    tiempoReal = {
      difundirNuevaJornadaAcopio: jest.fn(),
      difundirActualizacionAcopio: jest.fn(),
      notificarResultadoCorreo: jest.fn(),
    };
    servicio = new AcopiosService(
      acopios,
      dataSource,
      notificaciones,
      tiempoReal,
    );
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('valida y transforma los cuatro DTOs de acopios', async () => {
    const crear = plainToInstance(CrearPuntoAcopioDto, {
      nombre: 'Punto Centro',
      descripcion: 'Recibimos plástico limpio.',
      barrio: 'Centro',
      direccionReferencia: 'Parque principal',
      tipoMaterial: 'Plástico',
      capacidadMaximaKg: '12.50',
    });
    const actualizar = plainToInstance(ActualizarPuntoAcopioDto, {
      descripcion: 'Recibimos plástico limpio.',
      activo: 'false',
    });
    const filtros = plainToInstance(FiltrarPuntosAcopioDto, {
      pagina: '2',
      limite: '5',
      activo: 'false',
    });
    const aporte = plainToInstance(RegistrarAporteDto, {
      cantidadKg: '0.25',
      descripcion: 'Botellas plásticas limpias',
    });

    expect(await validate(crear)).toHaveLength(0);
    expect(await validate(actualizar)).toHaveLength(0);
    expect(await validate(filtros)).toHaveLength(0);
    expect(await validate(aporte)).toHaveLength(0);
    expect(actualizar.activo).toBe(false);
    expect(filtros).toMatchObject({ pagina: 2, limite: 5, activo: false });
  });

  it('rechaza cantidades con más de dos decimales', async () => {
    const aporte = plainToInstance(RegistrarAporteDto, {
      cantidadKg: '0.255',
      descripcion: 'Botellas plásticas limpias',
    });

    expect(await validate(aporte)).not.toHaveLength(0);
  });

  it('pagina y filtra por barrio y activo=false', async () => {
    acopios.findAndCount.mockResolvedValue([[], 12]);

    const resultado = await servicio.listarPuntos({
      pagina: 2,
      limite: 5,
      barrio: 'Centro',
      activo: false,
    });

    expect(acopios.findAndCount).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { barrio: expect.anything(), activo: false },
        skip: 5,
        take: 5,
      }),
    );
    expect(resultado._enlaces.next?.href).toBe(
      '/api/v1/acopios/puntos?pagina=3&limite=5&barrio=Centro&activo=false',
    );
  });

  it('calcula ocupación y expone valores históricos desconocidos como null', async () => {
    acopios.findAndCount.mockResolvedValue([
      [
        crearPunto({ descripcion: 'Recepción de plástico limpio.' }),
        crearPunto({
          id: 2,
          nombre: 'Punto histórico',
          capacidadMaximaKg: null,
          acumuladoKg: null,
          tipoMaterial: null,
          gestor: null,
        }),
      ],
      2,
    ]);

    const resultado = await servicio.listarPuntos({ pagina: 1, limite: 10 });

    expect(resultado.datos[0]).toMatchObject({
      descripcion: 'Recepción de plástico limpio.',
      capacidadMaximaKg: 20,
      kilogramosAcumulados: 10.25,
      porcentajeOcupacion: 51.25,
    });
    expect(resultado.datos[1]).toMatchObject({
      capacidadMaximaKg: null,
      kilogramosAcumulados: null,
      porcentajeOcupacion: null,
    });
    expect(resultado.limitaciones).toHaveLength(1);
  });

  it('crea un punto con gestor real, acumulado cero y activo', async () => {
    const puntoCreado = crearPunto({
      gestor: { id: 14 } as Usuario,
      capacidadMaximaKg: '30.25',
      acumuladoKg: '0.00',
    });
    acopios.create.mockReturnValue(puntoCreado);
    acopios.save.mockResolvedValue(puntoCreado);

    await expect(
      servicio.crearPunto(14, {
        nombre: 'Punto Nuevo',
        descripcion: 'Recepción de vidrio.',
        barrio: 'Centro',
        direccionReferencia: 'Parque',
        tipoMaterial: 'Vidrio',
        capacidadMaximaKg: 30.25,
      }),
    ).resolves.toBe(puntoCreado);

    expect(acopios.create).toHaveBeenCalledWith(
      expect.objectContaining({
        descripcion: 'Recepción de vidrio.',
        direccion: 'Parque',
        gestor: { id: 14 },
        capacidadMaximaKg: '30.25',
        acumuladoKg: '0.00',
        activo: true,
      }),
    );
    expect(tiempoReal.difundirNuevaJornadaAcopio).toHaveBeenCalledWith(
      puntoCreado,
    );
    expect(acopios.save.mock.invocationCallOrder[0]).toBeLessThan(
      tiempoReal.difundirNuevaJornadaAcopio.mock.invocationCallOrder[0],
    );
  });

  it('conserva el punto guardado si falla su difusión WebSocket', async () => {
    const puntoCreado = crearPunto({ id: 21 });
    acopios.create.mockReturnValue(puntoCreado);
    acopios.save.mockResolvedValue(puntoCreado);
    tiempoReal.difundirNuevaJornadaAcopio.mockImplementation(() => {
      throw new Error('gateway apagado');
    });
    const advertencia = jest
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation();

    await expect(
      servicio.crearPunto(14, {
        nombre: 'Punto Nuevo',
        barrio: 'Centro',
        direccionReferencia: 'Parque',
        tipoMaterial: 'Vidrio',
        capacidadMaximaKg: 30,
      }),
    ).resolves.toBe(puntoCreado);

    expect(acopios.save).toHaveBeenCalledTimes(1);
    expect(advertencia).toHaveBeenCalledWith(
      expect.stringContaining('punto de acopio 21'),
    );
  });

  it('actualiza el punto con autorización administrativa y bloqueo pesimista', async () => {
    const punto = crearPunto();
    const queryRunner = crearQueryRunner(punto);
    jest
      .spyOn(dataSource, 'createQueryRunner')
      .mockReturnValue(queryRunner.runner as unknown as QueryRunner);

    await servicio.actualizarPunto(
      1,
      { id: 3, rol: RolUsuario.ADMINISTRADOR },
      {
        capacidadMaximaKg: 25,
        activo: false,
        descripcion: 'Recepción de plástico y vidrio.',
      },
    );

    expect(queryRunner.consultaAcopio.setLock).toHaveBeenCalledWith(
      'pessimistic_write',
    );
    expect(queryRunner.runner.connect).toHaveBeenCalled();
    expect(queryRunner.runner.startTransaction).toHaveBeenCalled();
    expect(queryRunner.manager.save).toHaveBeenCalledWith(
      Acopio,
      expect.objectContaining({
        capacidadMaximaKg: '25.00',
        activo: false,
        descripcion: 'Recepción de plástico y vidrio.',
      }),
    );
    expect(queryRunner.runner.commitTransaction).toHaveBeenCalled();
    expect(queryRunner.runner.release).toHaveBeenCalled();
  });

  it('rechaza usuarios normales al administrar puntos', async () => {
    const queryRunner = crearQueryRunner(crearPunto());
    jest
      .spyOn(dataSource, 'createQueryRunner')
      .mockReturnValue(queryRunner.runner as unknown as QueryRunner);

    await expect(
      servicio.actualizarPunto(
        1,
        { id: 6, rol: RolUsuario.USUARIO },
        { activo: false },
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);

    expect(queryRunner.runner.rollbackTransaction).toHaveBeenCalled();
    expect(queryRunner.runner.release).toHaveBeenCalled();
  });

  it('permite al gestor propietario actualizar su punto', async () => {
    const queryRunner = crearQueryRunner(
      crearPunto({ gestor: { id: 5 } as Usuario }),
    );
    jest
      .spyOn(dataSource, 'createQueryRunner')
      .mockReturnValue(queryRunner.runner as unknown as QueryRunner);

    await servicio.actualizarPunto(
      1,
      { id: 5, rol: RolUsuario.GESTOR_ACOPIO },
      { activo: false },
    );

    expect(queryRunner.consultaAcopio.leftJoinAndSelect).toHaveBeenCalledWith(
      'acopio.gestor',
      'gestor',
    );
    expect(queryRunner.manager.save).toHaveBeenCalledWith(
      Acopio,
      expect.objectContaining({ activo: false }),
    );
    expect(queryRunner.runner.commitTransaction).toHaveBeenCalled();
    expect(queryRunner.runner.release).toHaveBeenCalled();
  });

  it('rechaza al gestor que intenta actualizar un punto ajeno', async () => {
    const queryRunner = crearQueryRunner(
      crearPunto({ gestor: { id: 5 } as Usuario }),
    );
    jest
      .spyOn(dataSource, 'createQueryRunner')
      .mockReturnValue(queryRunner.runner as unknown as QueryRunner);

    await expect(
      servicio.actualizarPunto(
        1,
        { id: 6, rol: RolUsuario.GESTOR_ACOPIO },
        { activo: false },
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);

    expect(queryRunner.runner.rollbackTransaction).toHaveBeenCalled();
    expect(queryRunner.runner.release).toHaveBeenCalled();
    expect(queryRunner.manager.save).not.toHaveBeenCalled();
  });

  it('revierte una reducción de capacidad por debajo del acumulado', async () => {
    const queryRunner = crearQueryRunner(crearPunto());
    jest
      .spyOn(dataSource, 'createQueryRunner')
      .mockReturnValue(queryRunner.runner as unknown as QueryRunner);

    await expect(
      servicio.actualizarPunto(
        1,
        { id: 3, rol: RolUsuario.ADMINISTRADOR },
        { capacidadMaximaKg: 10 },
      ),
    ).rejects.toBeInstanceOf(ConflictException);

    expect(queryRunner.runner.rollbackTransaction).toHaveBeenCalled();
    expect(queryRunner.runner.release).toHaveBeenCalled();
    expect(queryRunner.manager.save).not.toHaveBeenCalled();
  });

  it('responde 404 al actualizar un punto inexistente', async () => {
    const queryRunner = crearQueryRunner(null);
    jest
      .spyOn(dataSource, 'createQueryRunner')
      .mockReturnValue(queryRunner.runner as unknown as QueryRunner);

    await expect(
      servicio.actualizarPunto(
        999,
        { id: 3, rol: RolUsuario.ADMINISTRADOR },
        { activo: false },
      ),
    ).rejects.toMatchObject({ status: 404 });

    expect(queryRunner.runner.rollbackTransaction).toHaveBeenCalled();
    expect(queryRunner.runner.release).toHaveBeenCalled();
  });

  it('responde 409 con el código de capacidad excedida', async () => {
    const error = new CapacidadAcopioExcedidaException(0.5, 0.6);

    expect(error.getStatus()).toBe(409);
    expect(error.getResponse()).toMatchObject({
      error: 'CAPACIDAD_ACOPIO_EXCEDIDA',
    });
  });

  it('registra el aporte, actualiza el acumulado y envía el correo después del commit', async () => {
    const punto = crearPunto();
    const queryRunner = crearQueryRunner(punto);
    const vecino = {
      id: 22,
      correo: 'vecino@example.org',
      nombre: 'Vecino',
    };
    jest
      .spyOn(dataSource, 'createQueryRunner')
      .mockReturnValue(queryRunner.runner as unknown as QueryRunner);
    jest.spyOn(dataSource, 'getRepository').mockReturnValue({
      findOne: jest.fn().mockResolvedValue(vecino),
    } as never);

    const resultado = await servicio.registrarAporte(1, 22, {
      cantidadKg: 0.1,
      descripcion: 'Botellas limpias',
    });

    expect(queryRunner.consultaAcopio.setLock).toHaveBeenCalledWith(
      'pessimistic_write',
    );
    expect(queryRunner.runner.connect).toHaveBeenCalled();
    expect(queryRunner.runner.startTransaction).toHaveBeenCalled();
    expect(queryRunner.repositorioDonacion.create).toHaveBeenCalledWith(
      expect.objectContaining({
        cantidadKg: '0.10',
        estado: EstadoDonacion.RECIBIDA,
        usuario: { id: 22 },
      }),
    );
    expect(queryRunner.manager.save).toHaveBeenCalledWith(
      Acopio,
      expect.objectContaining({ acumuladoKg: '10.35' }),
    );
    expect(queryRunner.runner.commitTransaction).toHaveBeenCalled();
    expect(queryRunner.runner.rollbackTransaction).not.toHaveBeenCalled();
    expect(queryRunner.runner.release).toHaveBeenCalled();
    expect(tiempoReal.difundirActualizacionAcopio).toHaveBeenCalledWith({
      puntoId: 1,
      kilogramosAcumulados: 10.35,
      porcentajeOcupacion: 51.75,
    });
    expect(queryRunner.runner.commitTransaction.mock.invocationCallOrder[0]).toBeLessThan(
      tiempoReal.difundirActualizacionAcopio.mock.invocationCallOrder[0],
    );
    expect(
      notificaciones.enviarComprobanteAcopio.mock.invocationCallOrder[0],
    ).toBeGreaterThan(
      queryRunner.runner.commitTransaction.mock.invocationCallOrder[0],
    );
    expect(notificaciones.enviarComprobanteAcopio).toHaveBeenCalledWith(
      'vecino@example.org',
      'Vecino',
      'Punto Centro',
      'Centro',
      0.1,
      'Botellas limpias',
    );
    expect(resultado.id).toBe(9);
  });

  it('revierte y no notifica cuando el aporte supera la capacidad', async () => {
    const punto = crearPunto({
      capacidadMaximaKg: '10.00',
      acumuladoKg: '9.50',
    });
    const queryRunner = crearQueryRunner(punto);
    jest
      .spyOn(dataSource, 'createQueryRunner')
      .mockReturnValue(queryRunner.runner as unknown as QueryRunner);

    await expect(
      servicio.registrarAporte(1, 22, {
        cantidadKg: 0.6,
        descripcion: 'Botellas limpias',
      }),
    ).rejects.toBeInstanceOf(CapacidadAcopioExcedidaException);

    expect(queryRunner.runner.rollbackTransaction).toHaveBeenCalled();
    expect(queryRunner.runner.release).toHaveBeenCalled();
    expect(notificaciones.enviarComprobanteAcopio).not.toHaveBeenCalled();
    expect(tiempoReal.difundirActualizacionAcopio).not.toHaveBeenCalled();
  });

  it('revierte y no notifica cuando la jornada está cerrada', async () => {
    const queryRunner = crearQueryRunner(crearPunto({ activo: false }));
    jest
      .spyOn(dataSource, 'createQueryRunner')
      .mockReturnValue(queryRunner.runner as unknown as QueryRunner);

    await expect(
      servicio.registrarAporte(1, 22, {
        cantidadKg: 0.5,
        descripcion: 'Botellas limpias',
      }),
    ).rejects.toBeInstanceOf(ConflictException);

    expect(queryRunner.runner.rollbackTransaction).toHaveBeenCalled();
    expect(queryRunner.runner.release).toHaveBeenCalled();
    expect(notificaciones.enviarComprobanteAcopio).not.toHaveBeenCalled();
  });

  it('revierte cuando el punto no existe', async () => {
    const queryRunner = crearQueryRunner(null);
    jest
      .spyOn(dataSource, 'createQueryRunner')
      .mockReturnValue(queryRunner.runner as unknown as QueryRunner);

    await expect(
      servicio.registrarAporte(999, 22, {
        cantidadKg: 0.5,
        descripcion: 'Botellas limpias',
      }),
    ).rejects.toMatchObject({ status: 404 });

    expect(queryRunner.runner.rollbackTransaction).toHaveBeenCalled();
    expect(queryRunner.runner.release).toHaveBeenCalled();
  });

  it('conserva el resultado exitoso y advierte si falla el correo tras el commit', async () => {
    const queryRunner = crearQueryRunner(crearPunto());
    jest
      .spyOn(dataSource, 'createQueryRunner')
      .mockReturnValue(queryRunner.runner as unknown as QueryRunner);
    jest.spyOn(dataSource, 'getRepository').mockReturnValue({
      findOne: jest.fn().mockResolvedValue({
        id: 22,
        correo: 'vecino@example.org',
        nombre: 'Vecino',
      }),
    } as never);
    notificaciones.enviarComprobanteAcopio.mockResolvedValue(false);
    const advertencia = jest
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation();

    const resultado = await servicio.registrarAporte(1, 22, {
      cantidadKg: 0.5,
      descripcion: 'Botellas limpias',
    });

    expect(resultado).toMatchObject({
      id: 9,
      comprobanteEnviado: false,
      aviso:
        'El aporte quedó registrado, pero el comprobante no pudo enviarse. No repita el aporte.',
    });
    expect(queryRunner.runner.commitTransaction).toHaveBeenCalled();
    expect(queryRunner.runner.rollbackTransaction).not.toHaveBeenCalled();
    expect(queryRunner.runner.release).toHaveBeenCalled();
    expect(advertencia).toHaveBeenCalledWith(
      expect.stringContaining('No debe repetirse el aporte'),
    );
  });

  it('no revierte ni falla un aporte confirmado si falla el broadcast', async () => {
    const queryRunner = crearQueryRunner(crearPunto());
    jest
      .spyOn(dataSource, 'createQueryRunner')
      .mockReturnValue(queryRunner.runner as unknown as QueryRunner);
    jest.spyOn(dataSource, 'getRepository').mockReturnValue({
      findOne: jest.fn().mockResolvedValue({
        id: 22,
        correo: 'vecino@example.org',
        nombre: 'Vecino',
      }),
    } as never);
    tiempoReal.difundirActualizacionAcopio.mockImplementation(() => {
      throw new Error('gateway apagado');
    });
    const advertencia = jest
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation();

    await expect(
      servicio.registrarAporte(1, 22, {
        cantidadKg: 0.5,
        descripcion: 'Botellas limpias',
      }),
    ).resolves.toMatchObject({ comprobanteEnviado: true });

    expect(queryRunner.runner.commitTransaction).toHaveBeenCalled();
    expect(queryRunner.runner.rollbackTransaction).not.toHaveBeenCalled();
    expect(advertencia).toHaveBeenCalledWith(
      expect.stringContaining('quedó confirmado'),
    );
  });
});

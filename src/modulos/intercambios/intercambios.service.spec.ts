import { Logger } from '@nestjs/common';
import { ArticuloYaReservadoException } from '../../comun/excepciones/articulo-ya-reservado.exception';
import { EstadoArticulo } from '../../comun/enumeraciones/estado-articulo.enum';
import { EstadoIntercambio } from '../../comun/enumeraciones/estado-intercambio.enum';
import { IntercambiosService } from './intercambios.service';

function crearQueryRunner(intercambio: any) {
  const manager = {
    getRepository: jest.fn(() => ({
      createQueryBuilder: jest.fn(() => ({
        leftJoinAndSelect: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        setLock: jest.fn().mockReturnThis(),
        getOne: jest.fn().mockResolvedValue(intercambio),
      })),
    })),
    save: jest.fn().mockImplementation(async (valor) => valor),
    createQueryBuilder: jest.fn(() => ({
      update: jest.fn().mockReturnThis(),
      set: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      execute: jest.fn().mockResolvedValue(undefined),
    })),
  };
  const runner: any = {
    connect: jest.fn(),
    startTransaction: jest.fn(),
    commitTransaction: jest.fn(),
    rollbackTransaction: jest.fn(),
    release: jest.fn(),
    manager,
  };
  return runner;
}

describe('IntercambiosService transacciones', () => {
  it('acepta exitosamente y envia notificacion', async () => {
    const intercambio: any = {
      id: 1,
      estado: EstadoIntercambio.PENDIENTE,
      articulo: {
        id: 1,
        titulo: 'Canasta',
        barrio: 'Centro',
        estado: EstadoArticulo.DISPONIBLE,
        usuario: { id: 1 },
      },
      proponente: {
        id: 2,
        correo: 'vecino@mocoa.co',
        nombre: 'Vecino',
      },
    };
    const runner = crearQueryRunner(intercambio);
    const dataSource: any = {
      createQueryRunner: jest.fn(() => runner),
    };
    const notificaciones: any = {
      enviarIntercambioAceptado: jest.fn().mockResolvedValue(undefined),
    };
    const tiempoReal: any = {
      notificarCambioEstadoIntercambio: jest.fn(),
    };
    const servicio = new IntercambiosService(
      dataSource,
      {} as never,
      notificaciones,
      tiempoReal,
    );

    await servicio.aceptar(1, 1);
    expect(runner.startTransaction).toHaveBeenCalled();
    expect(runner.commitTransaction).toHaveBeenCalled();
    expect(runner.release).toHaveBeenCalled();
    expect(notificaciones.enviarIntercambioAceptado).toHaveBeenCalled();
    expect(tiempoReal.notificarCambioEstadoIntercambio).toHaveBeenCalledWith(
      1,
      { estado: EstadoIntercambio.ACEPTADO },
    );
    expect(runner.commitTransaction.mock.invocationCallOrder[0]).toBeLessThan(
      tiempoReal.notificarCambioEstadoIntercambio.mock.invocationCallOrder[0],
    );
  });

  it('hace rollback ante doble reserva', async () => {
    const intercambio: any = {
      id: 1,
      estado: EstadoIntercambio.PENDIENTE,
      articulo: {
        id: 1,
        titulo: 'Canasta',
        barrio: 'Centro',
        estado: EstadoArticulo.RESERVADO,
        usuario: { id: 1 },
      },
      proponente: { id: 2 },
    };
    const runner = crearQueryRunner(intercambio);
    const servicio = new IntercambiosService(
      { createQueryRunner: () => runner } as never,
      {} as never,
      {} as never,
    );
    await expect(servicio.aceptar(1, 1)).rejects.toBeInstanceOf(
      ArticuloYaReservadoException,
    );
    expect(runner.rollbackTransaction).toHaveBeenCalled();
    expect(runner.release).toHaveBeenCalled();
  });

  it('cancelacion ya cancelada es idempotente', async () => {
    const intercambio: any = {
      id: 1,
      estado: EstadoIntercambio.CANCELADO,
      articulo: {
        id: 1,
        usuario: { id: 1 },
      },
      proponente: { id: 2 },
    };
    const runner = crearQueryRunner(intercambio);
    const servicio = new IntercambiosService(
      { createQueryRunner: () => runner } as never,
      {} as never,
      {} as never,
    );
    await expect(servicio.cancelar(1, 1)).resolves.toBe(
      intercambio,
    );
    expect(runner.commitTransaction).toHaveBeenCalled();
    expect(runner.rollbackTransaction).not.toHaveBeenCalled();
  });

  it('emite el estado completado después de confirmar la transacción', async () => {
    const intercambio: any = {
      id: 3,
      estado: EstadoIntercambio.ACEPTADO,
      articulo: {
        id: 8,
        estado: EstadoArticulo.RESERVADO,
        usuario: { id: 1 },
      },
      proponente: { id: 2 },
    };
    const runner = crearQueryRunner(intercambio);
    const tiempoReal = {
      notificarCambioEstadoIntercambio: jest.fn(),
    };
    const servicio = new IntercambiosService(
      { createQueryRunner: () => runner } as never,
      {} as never,
      {} as never,
      tiempoReal as never,
    );

    await servicio.completar(3, 1);

    expect(tiempoReal.notificarCambioEstadoIntercambio).toHaveBeenCalledWith(
      3,
      { estado: EstadoIntercambio.COMPLETADO },
    );
    expect(runner.commitTransaction.mock.invocationCallOrder[0]).toBeLessThan(
      tiempoReal.notificarCambioEstadoIntercambio.mock.invocationCallOrder[0],
    );
  });

  it('emite el estado cancelado después de confirmar la transacción', async () => {
    const intercambio: any = {
      id: 4,
      estado: EstadoIntercambio.ACEPTADO,
      articulo: {
        id: 9,
        estado: EstadoArticulo.RESERVADO,
        usuario: { id: 1 },
      },
      proponente: { id: 2 },
    };
    const runner = crearQueryRunner(intercambio);
    const tiempoReal = {
      notificarCambioEstadoIntercambio: jest.fn(),
    };
    const servicio = new IntercambiosService(
      { createQueryRunner: () => runner } as never,
      {} as never,
      {} as never,
      tiempoReal as never,
    );

    await servicio.cancelar(4, 2);

    expect(tiempoReal.notificarCambioEstadoIntercambio).toHaveBeenCalledWith(
      4,
      { estado: EstadoIntercambio.CANCELADO },
    );
    expect(runner.commitTransaction.mock.invocationCallOrder[0]).toBeLessThan(
      tiempoReal.notificarCambioEstadoIntercambio.mock.invocationCallOrder[0],
    );
  });

  it('no revierte una transacción confirmada si falla el gateway', async () => {
    const intercambio: any = {
      id: 5,
      estado: EstadoIntercambio.PENDIENTE,
      articulo: {
        id: 10,
        titulo: 'Canasta',
        barrio: 'Centro',
        estado: EstadoArticulo.DISPONIBLE,
        usuario: { id: 1 },
      },
      proponente: { id: 2, correo: 'vecino@example.org', nombre: 'Vecino' },
    };
    const runner = crearQueryRunner(intercambio);
    const notificaciones = {
      enviarIntercambioAceptado: jest.fn().mockResolvedValue(undefined),
    };
    const tiempoReal = {
      notificarCambioEstadoIntercambio: jest.fn(() => {
        throw new Error('gateway apagado');
      }),
    };
    const servicio = new IntercambiosService(
      { createQueryRunner: () => runner } as never,
      {} as never,
      notificaciones as never,
      tiempoReal as never,
    );
    jest.spyOn(Logger.prototype, 'warn').mockImplementation();

    await expect(servicio.aceptar(5, 1)).resolves.toBe(intercambio);

    expect(runner.commitTransaction).toHaveBeenCalled();
    expect(runner.rollbackTransaction).not.toHaveBeenCalled();
    expect(notificaciones.enviarIntercambioAceptado).toHaveBeenCalled();
  });
});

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
    const servicio = new IntercambiosService(
      dataSource,
      {} as never,
      notificaciones,
    );

    await servicio.aceptar(1, 1);
    expect(runner.startTransaction).toHaveBeenCalled();
    expect(runner.commitTransaction).toHaveBeenCalled();
    expect(runner.release).toHaveBeenCalled();
    expect(notificaciones.enviarIntercambioAceptado).toHaveBeenCalled();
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
});

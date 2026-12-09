import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { ArticulosService } from './articulos.service';
import { EstadoArticulo } from '../../comun/enumeraciones/estado-articulo.enum';
import { RolUsuario } from '../../comun/enumeraciones/rol-usuario.enum';

describe('ArticulosService', () => {
  function crearServicio(articulos: any, etiquetas: any = {}) {
    return new ArticulosService(articulos, etiquetas);
  }

  it('retorna detalle con enlaces HATEOAS', async () => {
    const articulos = {
      findOne: jest.fn().mockResolvedValue({
        id: 1,
        titulo: 'Canasta',
        barrio: 'Centro',
        usuario: { id: 1, perfil: null },
        etiquetas: [],
      }),
    };
    const resultado = await crearServicio(articulos).obtenerPorId(1);
    expect(resultado._enlaces).toEqual(
      expect.objectContaining({
        self: '/api/v1/articulos/1',
        solicitar_intercambio: '/api/v1/intercambios',
      }),
    );
  });

  it('retorna 404 cuando el articulo no existe', async () => {
    const servicio = crearServicio({
      findOne: jest.fn().mockResolvedValue(null),
    });
    await expect(servicio.obtenerPorId(999)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('rechaza editar o eliminar a otro usuario', async () => {
    const articulo = {
      id: 'a1',
      estado: EstadoArticulo.DISPONIBLE,
      usuario: { id: 'dueno' },
      etiquetas: [],
    };
    const articulos = {
      findOne: jest.fn().mockResolvedValue(articulo),
      save: jest.fn(),
      softDelete: jest.fn(),
    };
    const servicio = crearServicio(articulos);
    const otro = { id: 'otro', rol: RolUsuario.USUARIO } as never;
    await expect(
      servicio.actualizar(1, otro, { titulo: 'Cambiado' }),
    ).rejects.toBeInstanceOf(ForbiddenException);
    await expect(servicio.eliminar(1, otro)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('emite el evento de barrio solo después de guardar el artículo', async () => {
    const creado = {
      id: 17,
      titulo: 'Canasta',
      barrio: 'Olímpico',
      tipo: 'intercambio',
    };
    const articulos = {
      create: jest.fn().mockReturnValue(creado),
      save: jest.fn().mockResolvedValue(creado),
    };
    const tiempoReal = {
      notificarNuevoArticuloBarrio: jest.fn(),
    };
    const servicio = new ArticulosService(
      articulos as never,
      {} as never,
      tiempoReal as never,
    );

    await expect(
      servicio.crear(
        3,
        {
          titulo: 'Canasta',
          descripcion: 'En buen estado',
          tipo: 'intercambio',
          barrio: 'Olímpico',
        } as never,
      ),
    ).resolves.toBe(creado);

    expect(tiempoReal.notificarNuevoArticuloBarrio).toHaveBeenCalledWith(
      'Olímpico',
      creado,
    );
    expect(articulos.save.mock.invocationCallOrder[0]).toBeLessThan(
      tiempoReal.notificarNuevoArticuloBarrio.mock.invocationCallOrder[0],
    );
  });
});

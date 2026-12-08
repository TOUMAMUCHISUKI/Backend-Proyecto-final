import { QueryRunner, Table } from 'typeorm';
import { EsquemaInicial20261207213600 } from '../migraciones/20261207213600-EsquemaInicial';

describe('EsquemaInicial20261207213600', () => {
  it('crea las ocho entidades y la tabla puente con claves foráneas', async () => {
    const tablas: Table[] = [];
    const queryRunner = {
      createTable: async (tabla: Table) => {
        tablas.push(tabla);
      },
    } as unknown as QueryRunner;

    await new EsquemaInicial20261207213600().up(queryRunner);

    expect(tablas.map((tabla) => tabla.name)).toEqual([
      'usuarios',
      'perfiles_usuario',
      'etiquetas',
      'articulos',
      'solicitudes_intercambio',
      'mensajes_chat',
      'puntos_acopio',
      'aportes_acopio',
      'articulos_etiquetas',
    ]);
    expect(
      tablas.find((tabla) => tabla.name === 'perfiles_usuario')?.indices.some(
        (indice) => indice.isUnique && indice.columnNames.includes('usuario_id'),
      ),
    ).toBe(true);
    expect(
      tablas.find((tabla) => tabla.name === 'articulos_etiquetas')
        ?.foreignKeys,
    ).toHaveLength(2);
  });
});

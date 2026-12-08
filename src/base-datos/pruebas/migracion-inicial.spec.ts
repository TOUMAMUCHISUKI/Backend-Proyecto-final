import { QueryRunner, Table } from 'typeorm';
import { CrearEsquemaInicial20261207213600 } from '../migraciones/20261207213600-CrearEsquemaInicial';

describe('CrearEsquemaInicial20261207213600', () => {
  it('crea las entidades y tablas de unión con claves foráneas', async () => {
    const tablas: Table[] = [];
    const queryRunner = {
      createTable: async (tabla: Table) => {
        tablas.push(tabla);
      },
    } as unknown as QueryRunner;

    await new CrearEsquemaInicial20261207213600().up(queryRunner);

    expect(tablas.map((tabla) => tabla.name)).toEqual([
      'usuarios',
      'perfiles_usuario',
      'etiquetas',
      'articulos',
      'intercambios',
      'acopios',
      'donaciones',
      'notificaciones',
      'articulos_etiquetas',
      'intercambios_articulos',
      'mensajes_chat',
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
    expect(
      tablas.find((tabla) => tabla.name === 'intercambios_articulos')
        ?.foreignKeys,
    ).toHaveLength(2);
  });
});

import {
  MigrationInterface,
  QueryRunner,
  Table,
  TableColumnOptions,
  TableForeignKey,
  TableIndex,
} from 'typeorm';

const id: TableColumnOptions = {
  name: 'id',
  type: 'int',
  isGenerated: true,
  generationStrategy: 'increment',
  unsigned: true,
  isPrimary: true,
  isNullable: false,
};

const creadoEn: TableColumnOptions = {
  name: 'creado_en',
  type: 'datetime',
  precision: 6,
  default: 'CURRENT_TIMESTAMP(6)',
};

const actualizadoEn: TableColumnOptions = {
  name: 'actualizado_en',
  type: 'datetime',
  precision: 6,
  default: 'CURRENT_TIMESTAMP(6)',
  onUpdate: 'CURRENT_TIMESTAMP(6)',
};

function crearTabla(
  nombre: string,
  columns: TableColumnOptions[],
  indices: TableIndex[] = [],
  foreignKeys: TableForeignKey[] = [],
): Table {
  return new Table({
    name: nombre,
    columns: columns.map((columna) =>
      ['varchar', 'text', 'enum'].includes(columna.type)
        ? {
            ...columna,
            charset: 'utf8mb4',
            collation: 'utf8mb4_unicode_ci',
          }
        : columna,
    ),
    indices,
    foreignKeys,
    engine: 'InnoDB',
  });
}

function crearClaveForanea(
  nombre: string,
  columna: string,
  tablaReferenciada: string,
  alEliminar: 'CASCADE' | 'RESTRICT' | 'SET NULL',
): TableForeignKey {
  return new TableForeignKey({
    name: nombre,
    columnNames: [columna],
    referencedTableName: tablaReferenciada,
    referencedColumnNames: ['id'],
    onDelete: alEliminar,
  });
}

function indiceUnico(nombre: string, columna: string): TableIndex {
  return new TableIndex({
    name: nombre,
    columnNames: [columna],
    isUnique: true,
  });
}

function indice(nombre: string, columna: string): TableIndex {
  return new TableIndex({ name: nombre, columnNames: [columna] });
}

export class CrearEsquemaInicial20261207213600
  implements MigrationInterface
{
  name = 'CrearEsquemaInicial20261207213600';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.createTable(
      crearTabla(
        'usuarios',
        [
          id,
          { name: 'correo', type: 'varchar', length: '254' },
          { name: 'contrasena_hash', type: 'varchar', length: '255' },
          { name: 'nombre', type: 'varchar', length: '120' },
          { name: 'barrio', type: 'varchar', length: '100' },
          {
            name: 'telefono',
            type: 'varchar',
            length: '30',
            isNullable: true,
          },
          {
            name: 'rol',
            type: 'enum',
            enum: ['administrador', 'usuario'],
            default: "'usuario'",
          },
          { name: 'activo', type: 'boolean', default: true },
          creadoEn,
          actualizadoEn,
        ],
        [indiceUnico('uq_usuarios_correo', 'correo')],
      ),
    );

    await queryRunner.createTable(
      crearTabla(
        'perfiles_usuario',
        [
          id,
          { name: 'usuario_id', type: 'int', unsigned: true },
          { name: 'biografia', type: 'text', isNullable: true },
          {
            name: 'foto_url',
            type: 'varchar',
            length: '500',
            isNullable: true,
          },
          {
            name: 'intercambios_exitosos',
            type: 'int',
            unsigned: true,
            default: 0,
          },
          {
            name: 'puntaje_confianza',
            type: 'int',
            unsigned: true,
            default: 0,
          },
        ],
        [indiceUnico('uq_perfiles_usuario_usuario_id', 'usuario_id')],
        [
          crearClaveForanea(
            'fk_perfiles_usuario_usuario',
            'usuario_id',
            'usuarios',
            'CASCADE',
          ),
        ],
      ),
    );

    await queryRunner.createTable(
      crearTabla(
        'etiquetas',
        [
          id,
          { name: 'nombre', type: 'varchar', length: '80' },
          { name: 'slug', type: 'varchar', length: '80' },
        ],
        [
          indiceUnico('uq_etiquetas_nombre', 'nombre'),
          indiceUnico('uq_etiquetas_slug', 'slug'),
        ],
      ),
    );

    await queryRunner.createTable(
      crearTabla(
        'articulos',
        [
          id,
          { name: 'titulo', type: 'varchar', length: '150' },
          { name: 'descripcion', type: 'text' },
          {
            name: 'tipo',
            type: 'enum',
            enum: ['intercambio', 'donacion', 'acopio'],
            default: "'intercambio'",
          },
          { name: 'barrio', type: 'varchar', length: '100' },
          {
            name: 'estado',
            type: 'enum',
            enum: ['disponible', 'reservado', 'intercambiado', 'donado', 'inactivo'],
            default: "'disponible'",
          },
          { name: 'usuario_id', type: 'int', unsigned: true },
          creadoEn,
          actualizadoEn,
          {
            name: 'eliminado_en',
            type: 'datetime',
            precision: 6,
            isNullable: true,
          },
        ],
        [indice('idx_articulos_usuario_id', 'usuario_id')],
        [
          crearClaveForanea(
            'fk_articulos_usuario',
            'usuario_id',
            'usuarios',
            'CASCADE',
          ),
        ],
      ),
    );

    await queryRunner.createTable(
      crearTabla(
        'intercambios',
        [
          id,
          {
            name: 'estado',
            type: 'enum',
            enum: ['pendiente', 'aceptado', 'rechazado', 'completado', 'cancelado'],
            default: "'pendiente'",
          },
          { name: 'mensaje_inicial', type: 'text', isNullable: true },
          { name: 'proponente_id', type: 'int', unsigned: true },
          { name: 'receptor_id', type: 'int', unsigned: true },
          { name: 'articulo_id', type: 'int', unsigned: true, isNullable: true },
          creadoEn,
          actualizadoEn,
        ],
        [
          indice('idx_intercambios_proponente_id', 'proponente_id'),
          indice('idx_intercambios_receptor_id', 'receptor_id'),
        ],
        [
          crearClaveForanea(
            'fk_intercambios_proponente',
            'proponente_id',
            'usuarios',
            'CASCADE',
          ),
          crearClaveForanea(
            'fk_intercambios_receptor',
            'receptor_id',
            'usuarios',
            'CASCADE',
          ),
          crearClaveForanea(
            'fk_intercambios_articulo',
            'articulo_id',
            'articulos',
            'CASCADE',
          ),
        ],
      ),
    );

    await queryRunner.createTable(
      crearTabla(
        'acopios',
        [
          id,
          { name: 'nombre', type: 'varchar', length: '120' },
          { name: 'descripcion', type: 'text', isNullable: true },
          { name: 'direccion', type: 'varchar', length: '255' },
          { name: 'barrio', type: 'varchar', length: '100' },
          {
            name: 'telefono',
            type: 'varchar',
            length: '30',
            isNullable: true,
          },
          { name: 'activo', type: 'boolean', default: true },
          creadoEn,
          actualizadoEn,
        ],
      ),
    );

    await queryRunner.createTable(
      crearTabla(
        'donaciones',
        [
          id,
          { name: 'descripcion', type: 'text' },
          { name: 'cantidad', type: 'int', unsigned: true, default: 1 },
          {
            name: 'estado',
            type: 'enum',
            enum: ['pendiente', 'recibida', 'cancelada'],
            default: "'pendiente'",
          },
          {
            name: 'recibida_en',
            type: 'datetime',
            precision: 6,
            isNullable: true,
          },
          {
            name: 'usuario_id',
            type: 'int',
            unsigned: true,
            isNullable: true,
          },
          { name: 'acopio_id', type: 'int', unsigned: true },
          creadoEn,
          actualizadoEn,
        ],
        [
          indice('idx_donaciones_usuario_id', 'usuario_id'),
          indice('idx_donaciones_acopio_id', 'acopio_id'),
        ],
        [
          crearClaveForanea(
            'fk_donaciones_usuario',
            'usuario_id',
            'usuarios',
            'SET NULL',
          ),
          crearClaveForanea(
            'fk_donaciones_acopio',
            'acopio_id',
            'acopios',
            'RESTRICT',
          ),
        ],
      ),
    );

    await queryRunner.createTable(
      crearTabla(
        'notificaciones',
        [
          id,
          { name: 'titulo', type: 'varchar', length: '120' },
          { name: 'mensaje', type: 'text' },
          {
            name: 'tipo',
            type: 'enum',
            enum: ['intercambio', 'donacion', 'sistema'],
            default: "'sistema'",
          },
          { name: 'leida', type: 'boolean', default: false },
          { name: 'usuario_id', type: 'int', unsigned: true },
          creadoEn,
        ],
        [indice('idx_notificaciones_usuario_id', 'usuario_id')],
        [
          crearClaveForanea(
            'fk_notificaciones_usuario',
            'usuario_id',
            'usuarios',
            'CASCADE',
          ),
        ],
      ),
    );

    await queryRunner.createTable(
      crearTabla(
        'articulos_etiquetas',
        [
          {
            name: 'articulo_id',
            type: 'int',
            unsigned: true,
            isPrimary: true,
          },
          {
            name: 'etiqueta_id',
            type: 'int',
            unsigned: true,
            isPrimary: true,
          },
        ],
        [
          new TableIndex({
            name: 'IDX_692f3ae33c920d5961ff56adaf',
            columnNames: ['articulo_id'],
          }),
          new TableIndex({
            name: 'IDX_8ce71e2a5d30004db8c7c2fc09',
            columnNames: ['etiqueta_id'],
          }),
        ],
        [
          crearClaveForanea(
            'fk_articulos_etiquetas_articulo',
            'articulo_id',
            'articulos',
            'CASCADE',
          ),
          crearClaveForanea(
            'fk_articulos_etiquetas_etiqueta',
            'etiqueta_id',
            'etiquetas',
            'CASCADE',
          ),
        ],
      ),
    );

    await queryRunner.createTable(
      crearTabla(
        'intercambios_articulos',
        [
          {
            name: 'intercambio_id',
            type: 'int',
            unsigned: true,
            isPrimary: true,
          },
          {
            name: 'articulo_id',
            type: 'int',
            unsigned: true,
            isPrimary: true,
          },
        ],
        [
          new TableIndex({
            name: 'IDX_441623506d3c4dbb2f079a1b24',
            columnNames: ['intercambio_id'],
          }),
          new TableIndex({
            name: 'IDX_c64d68ca923b4bd9b916f3972b',
            columnNames: ['articulo_id'],
          }),
        ],
        [
          crearClaveForanea(
            'fk_intercambios_articulos_intercambio',
            'intercambio_id',
            'intercambios',
            'CASCADE',
          ),
          crearClaveForanea(
            'fk_intercambios_articulos_articulo',
            'articulo_id',
            'articulos',
            'CASCADE',
          ),
        ],
      ),
    );

    await queryRunner.createTable(
      crearTabla(
        'mensajes_chat',
        [
          id,
          { name: 'intercambio_id', type: 'int', unsigned: true },
          { name: 'usuario_id', type: 'int', unsigned: true },
          { name: 'contenido', type: 'text' },
          creadoEn,
        ],
        [
          indice('idx_mensajes_chat_intercambio_id', 'intercambio_id'),
          indice('idx_mensajes_chat_usuario_id', 'usuario_id'),
        ],
        [
          crearClaveForanea(
            'fk_mensajes_chat_intercambio',
            'intercambio_id',
            'intercambios',
            'CASCADE',
          ),
          crearClaveForanea(
            'fk_mensajes_chat_usuario',
            'usuario_id',
            'usuarios',
            'CASCADE',
          ),
        ],
      ),
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropTable('mensajes_chat');
    await queryRunner.dropTable('intercambios_articulos');
    await queryRunner.dropTable('articulos_etiquetas');
    await queryRunner.dropTable('notificaciones');
    await queryRunner.dropTable('donaciones');
    await queryRunner.dropTable('acopios');
    await queryRunner.dropTable('intercambios');
    await queryRunner.dropTable('articulos');
    await queryRunner.dropTable('etiquetas');
    await queryRunner.dropTable('perfiles_usuario');
    await queryRunner.dropTable('usuarios');
  }
}

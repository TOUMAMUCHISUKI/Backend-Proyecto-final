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
  type: 'varchar',
  length: '36',
  isPrimary: true,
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
  alEliminar: 'CASCADE' | 'RESTRICT',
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

export class EsquemaInicial20261207213600 implements MigrationInterface {
  name = 'EsquemaInicial20261207213600';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.createTable(
      crearTabla(
        'usuarios',
        [
          id,
          { name: 'correo', type: 'varchar', length: '150' },
          { name: 'contrasena_hash', type: 'varchar', length: '255' },
          {
            name: 'rol',
            type: 'enum',
            enum: ['VECINO', 'GESTOR_ACOPIO', 'ADMIN'],
            default: "'VECINO'",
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
          { name: 'usuario_id', type: 'varchar', length: '36' },
          { name: 'nombre_completo', type: 'varchar', length: '120' },
          {
            name: 'barrio',
            type: 'varchar',
            length: '100',
            default: "'Centro'",
          },
          {
            name: 'telefono',
            type: 'varchar',
            length: '30',
            isNullable: true,
          },
          {
            name: 'biografia',
            type: 'varchar',
            length: '300',
            isNullable: true,
          },
          {
            name: 'puntaje_confianza',
            type: 'int',
            default: 0,
          },
          {
            name: 'intercambios_exitosos',
            type: 'int',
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
          { name: 'nombre', type: 'varchar', length: '60' },
          { name: 'slug', type: 'varchar', length: '60' },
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
          { name: 'titulo', type: 'varchar', length: '140' },
          { name: 'descripcion', type: 'text' },
          {
            name: 'tipo',
            type: 'enum',
            enum: ['TRUEQUE', 'DONACION'],
          },
          {
            name: 'estado',
            type: 'enum',
            enum: ['DISPONIBLE', 'RESERVADO', 'COMPLETADO'],
            default: "'DISPONIBLE'",
          },
          { name: 'barrio', type: 'varchar', length: '100' },
          { name: 'dueno_id', type: 'varchar', length: '36' },
          creadoEn,
          actualizadoEn,
          {
            name: 'eliminado_en',
            type: 'datetime',
            precision: 6,
            isNullable: true,
          },
        ],
        [indice('idx_articulos_dueno_id', 'dueno_id')],
        [
          crearClaveForanea(
            'fk_articulos_dueno',
            'dueno_id',
            'usuarios',
            'RESTRICT',
          ),
        ],
      ),
    );

    await queryRunner.createTable(
      crearTabla(
        'solicitudes_intercambio',
        [
          id,
          { name: 'mensaje_inicial', type: 'varchar', length: '400' },
          {
            name: 'estado',
            type: 'enum',
            enum: [
              'PENDIENTE',
              'ACEPTADA',
              'RECHAZADA',
              'COMPLETADA',
              'CANCELADA',
            ],
            default: "'PENDIENTE'",
          },
          { name: 'articulo_id', type: 'varchar', length: '36' },
          { name: 'solicitante_id', type: 'varchar', length: '36' },
          creadoEn,
          actualizadoEn,
        ],
        [
          indice('idx_solicitudes_intercambio_articulo_id', 'articulo_id'),
          indice('idx_solicitudes_intercambio_solicitante_id', 'solicitante_id'),
        ],
        [
          crearClaveForanea(
            'fk_solicitudes_intercambio_articulo',
            'articulo_id',
            'articulos',
            'RESTRICT',
          ),
          crearClaveForanea(
            'fk_solicitudes_intercambio_solicitante',
            'solicitante_id',
            'usuarios',
            'RESTRICT',
          ),
        ],
      ),
    );

    await queryRunner.createTable(
      crearTabla(
        'mensajes_chat',
        [
          id,
          { name: 'contenido', type: 'varchar', length: '500' },
          {
            name: 'enviado_en',
            type: 'datetime',
            precision: 6,
            default: 'CURRENT_TIMESTAMP(6)',
          },
          { name: 'intercambio_id', type: 'varchar', length: '36' },
          { name: 'remitente_id', type: 'varchar', length: '36' },
        ],
        [
          indice('idx_mensajes_chat_intercambio_id', 'intercambio_id'),
          indice('idx_mensajes_chat_remitente_id', 'remitente_id'),
        ],
        [
          crearClaveForanea(
            'fk_mensajes_chat_intercambio',
            'intercambio_id',
            'solicitudes_intercambio',
            'CASCADE',
          ),
          crearClaveForanea(
            'fk_mensajes_chat_remitente',
            'remitente_id',
            'usuarios',
            'RESTRICT',
          ),
        ],
      ),
    );

    await queryRunner.createTable(
      crearTabla(
        'puntos_acopio',
        [
          id,
          { name: 'nombre', type: 'varchar', length: '140' },
          { name: 'barrio', type: 'varchar', length: '100' },
          { name: 'direccion_referencia', type: 'varchar', length: '200' },
          { name: 'tipo_material', type: 'varchar', length: '120' },
          {
            name: 'capacidad_maxima_kg',
            type: 'decimal',
            precision: 10,
            scale: 2,
          },
          {
            name: 'acumulado_kg',
            type: 'decimal',
            precision: 10,
            scale: 2,
            default: 0,
          },
          { name: 'activo', type: 'boolean', default: true },
          { name: 'gestor_id', type: 'varchar', length: '36' },
          creadoEn,
          actualizadoEn,
        ],
        [indice('idx_puntos_acopio_gestor_id', 'gestor_id')],
        [
          crearClaveForanea(
            'fk_puntos_acopio_gestor',
            'gestor_id',
            'usuarios',
            'RESTRICT',
          ),
        ],
      ),
    );

    await queryRunner.createTable(
      crearTabla(
        'aportes_acopio',
        [
          id,
          {
            name: 'cantidad_kg',
            type: 'decimal',
            precision: 10,
            scale: 2,
          },
          { name: 'descripcion', type: 'varchar', length: '300' },
          {
            name: 'registrado_en',
            type: 'datetime',
            precision: 6,
            default: 'CURRENT_TIMESTAMP(6)',
          },
          { name: 'punto_acopio_id', type: 'varchar', length: '36' },
          { name: 'vecino_id', type: 'varchar', length: '36' },
        ],
        [
          indice('idx_aportes_acopio_punto_acopio_id', 'punto_acopio_id'),
          indice('idx_aportes_acopio_vecino_id', 'vecino_id'),
        ],
        [
          crearClaveForanea(
            'fk_aportes_acopio_punto_acopio',
            'punto_acopio_id',
            'puntos_acopio',
            'RESTRICT',
          ),
          crearClaveForanea(
            'fk_aportes_acopio_vecino',
            'vecino_id',
            'usuarios',
            'RESTRICT',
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
            type: 'varchar',
            length: '36',
            isPrimary: true,
          },
          {
            name: 'etiqueta_id',
            type: 'varchar',
            length: '36',
            isPrimary: true,
          },
        ],
        [
          indice('idx_articulos_etiquetas_articulo_id', 'articulo_id'),
          indice('idx_articulos_etiquetas_etiqueta_id', 'etiqueta_id'),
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
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropTable('articulos_etiquetas');
    await queryRunner.dropTable('aportes_acopio');
    await queryRunner.dropTable('puntos_acopio');
    await queryRunner.dropTable('mensajes_chat');
    await queryRunner.dropTable('solicitudes_intercambio');
    await queryRunner.dropTable('articulos');
    await queryRunner.dropTable('etiquetas');
    await queryRunner.dropTable('perfiles_usuario');
    await queryRunner.dropTable('usuarios');
  }
}

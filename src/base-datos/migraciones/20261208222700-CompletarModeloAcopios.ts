import {
  MigrationInterface,
  QueryRunner,
  TableColumn,
  TableForeignKey,
  TableIndex,
} from 'typeorm';

export class CompletarModeloAcopios20261208222700
  implements MigrationInterface
{
  name = 'CompletarModeloAcopios20261208222700';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE \`usuarios\`
      MODIFY COLUMN \`rol\`
      ENUM('administrador', 'usuario', 'gestor_acopio')
      CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci
      NOT NULL DEFAULT 'usuario'
    `);
    await queryRunner.addColumns('acopios', [
      new TableColumn({
        name: 'tipo_material',
        type: 'varchar',
        length: '100',
        isNullable: true,
      }),
      new TableColumn({
        name: 'capacidad_maxima_kg',
        type: 'decimal',
        precision: 10,
        scale: 2,
        isNullable: true,
      }),
      new TableColumn({
        name: 'acumulado_kg',
        type: 'decimal',
        precision: 10,
        scale: 2,
        isNullable: true,
      }),
      new TableColumn({
        name: 'gestor_id',
        type: 'int',
        unsigned: true,
        isNullable: true,
      }),
    ]);
    await queryRunner.createIndex(
      'acopios',
      new TableIndex({
        name: 'idx_acopios_gestor_id',
        columnNames: ['gestor_id'],
      }),
    );
    await queryRunner.createForeignKey(
      'acopios',
      new TableForeignKey({
        name: 'fk_acopios_gestor',
        columnNames: ['gestor_id'],
        referencedTableName: 'usuarios',
        referencedColumnNames: ['id'],
        onDelete: 'SET NULL',
      }),
    );
    await queryRunner.addColumn(
      'donaciones',
      new TableColumn({
        name: 'cantidad_kg',
        type: 'decimal',
        precision: 10,
        scale: 2,
        isNullable: true,
      }),
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    const puntosConDatosNuevos = (await queryRunner.query(`
      SELECT COUNT(*) AS total
      FROM acopios
      WHERE tipo_material IS NOT NULL
        OR capacidad_maxima_kg IS NOT NULL
        OR acumulado_kg IS NOT NULL
        OR gestor_id IS NOT NULL
    `)) as Array<{ total: string | number }>;
    const aportesConKg = (await queryRunner.query(`
      SELECT COUNT(*) AS total
      FROM donaciones
      WHERE cantidad_kg IS NOT NULL
    `)) as Array<{ total: string | number }>;
    const usuariosGestores = (await queryRunner.query(`
      SELECT COUNT(*) AS total
      FROM usuarios
      WHERE rol = 'gestor_acopio'
    `)) as Array<{ total: string | number }>;

    if (
      Number(puntosConDatosNuevos[0]?.total ?? 0) > 0 ||
      Number(aportesConKg[0]?.total ?? 0) > 0 ||
      Number(usuariosGestores[0]?.total ?? 0) > 0
    ) {
      throw new Error(
        'No se puede revertir la migración de acopios: se perderían capacidades, gestores, materiales, cantidades en kg o roles de gestor. Exporte o reasigne esos datos antes de continuar.',
      );
    }

    await queryRunner.query(`
      ALTER TABLE \`usuarios\`
      MODIFY COLUMN \`rol\`
      ENUM('administrador', 'usuario')
      CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci
      NOT NULL DEFAULT 'usuario'
    `);
    await queryRunner.dropColumn('donaciones', 'cantidad_kg');
    await queryRunner.dropForeignKey('acopios', 'fk_acopios_gestor');
    await queryRunner.dropIndex('acopios', 'idx_acopios_gestor_id');
    await queryRunner.dropColumns('acopios', [
      'gestor_id',
      'acumulado_kg',
      'capacidad_maxima_kg',
      'tipo_material',
    ]);
  }
}

import { MigrationInterface, QueryRunner } from 'typeorm';

export class RestringirTelefonoUsuario20261209091500
  implements MigrationInterface
{
  name = 'RestringirTelefonoUsuario20261209091500';

  async up(queryRunner: QueryRunner): Promise<void> {
    const telefonosInvalidos = (await queryRunner.query(`
      SELECT COUNT(*) AS total
      FROM usuarios
      WHERE telefono IS NOT NULL
        AND (
          CHAR_LENGTH(telefono) <> 10
          OR telefono NOT REGEXP '^[0-9]{10}$'
        )
    `)) as Array<{ total: string | number }>;

    if (Number(telefonosInvalidos[0]?.total ?? 0) > 0) {
      throw new Error(
        'No se puede reducir usuarios.telefono a 10 dígitos: existen valores que requieren revisión manual. Corríjalos antes de ejecutar esta migración.',
      );
    }

    await queryRunner.query(`
      ALTER TABLE \`usuarios\`
      MODIFY COLUMN \`telefono\`
      VARCHAR(10) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NULL
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE \`usuarios\`
      MODIFY COLUMN \`telefono\`
      VARCHAR(30) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NULL
    `);
  }
}

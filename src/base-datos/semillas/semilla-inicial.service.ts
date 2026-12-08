import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectDataSource } from '@nestjs/typeorm';
import * as bcrypt from 'bcrypt';
import { DataSource, QueryRunner } from 'typeorm';
import { RolUsuario } from '../../comun/enumeraciones/rol-usuario.enum';
import { Etiqueta } from '../../modulos/articulos/entidades/etiqueta.entity';
import { PerfilUsuario } from '../../modulos/usuarios/entidades/perfil-usuario.entity';
import { Usuario } from '../../modulos/usuarios/entidades/usuario.entity';

const ETIQUETAS_INICIALES: Pick<Etiqueta, 'nombre' | 'slug'>[] = [
  { nombre: 'Útiles Escolares', slug: 'utiles-escolares' },
  { nombre: 'Ropa Infantil', slug: 'ropa-infantil' },
  { nombre: 'Reciclaje Limpio', slug: 'reciclaje-limpio' },
  { nombre: 'Insumos Agrícolas', slug: 'insumos-agricolas' },
  { nombre: 'Hogar', slug: 'hogar' },
  { nombre: 'Libros', slug: 'libros' },
];

@Injectable()
export class SemillaInicialService implements OnApplicationBootstrap {
  private readonly logger = new Logger(SemillaInicialService.name);

  constructor(
    @InjectDataSource() private readonly fuenteDatos: DataSource,
    private readonly configuracion: ConfigService,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    if (this.configuracion.get<string>('SEMILLA_ADMIN_ACTIVA') === 'true') {
      await this.ejecutarSemilla();
    }
  }

  async ejecutarSemilla(): Promise<void> {
    const queryRunner = this.fuenteDatos.createQueryRunner();
    await queryRunner.connect();

    try {
      await queryRunner.startTransaction();
      try {
        await this.crearAdministradorSiNoExiste(queryRunner);
        await this.insertarEtiquetas(queryRunner);
        await queryRunner.commitTransaction();
        this.logger.log('Semilla inicial aplicada correctamente.');
      } catch (error) {
        await queryRunner.rollbackTransaction();
        throw error;
      }
    } finally {
      await queryRunner.release();
    }
  }

  private async crearAdministradorSiNoExiste(
    queryRunner: QueryRunner,
  ): Promise<void> {
    const correo = this.configuracion
      .getOrThrow<string>('ADMIN_CORREO')
      .trim()
      .toLowerCase();
    const usuarios = queryRunner.manager.getRepository(Usuario);
    const existente = await usuarios.findOneBy({ correo });

    if (existente) {
      this.logger.log(`El administrador ${correo} ya existe; se omite.`);
      return;
    }

    const contrasena = this.configuracion.getOrThrow<string>(
      'ADMIN_CONTRASENA',
    );
    if (!contrasena) {
      throw new Error(
        'ADMIN_CONTRASENA debe configurarse para ejecutar la semilla.',
      );
    }

    const rondas = Number(
      this.configuracion.getOrThrow<string | number>('BCRYPT_RONDAS'),
    );
    if (!Number.isInteger(rondas) || rondas < 4 || rondas > 15) {
      throw new Error('BCRYPT_RONDAS debe estar entre 4 y 15.');
    }

    const usuario = await usuarios.save(
      usuarios.create({
        correo,
        contrasenaHash: await bcrypt.hash(contrasena, rondas),
        rol: RolUsuario.ADMIN,
        activo: true,
      }),
    );

    const perfiles = queryRunner.manager.getRepository(PerfilUsuario);
    await perfiles.save(
      perfiles.create({
        usuario,
        nombreCompleto:
          this.configuracion.getOrThrow<string>('ADMIN_NOMBRE'),
        barrio: this.configuracion.getOrThrow<string>('ADMIN_BARRIO'),
        telefono:
          this.configuracion.get<string>('ADMIN_TELEFONO')?.trim() || null,
      }),
    );
    this.logger.log(`Administrador inicial creado: ${correo}`);
  }

  private async insertarEtiquetas(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.manager
      .createQueryBuilder()
      .insert()
      .into(Etiqueta)
      .values(ETIQUETAS_INICIALES)
      .orIgnore()
      .execute();
  }
}

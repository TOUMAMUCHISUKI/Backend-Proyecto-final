import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';
import { DataSource, QueryRunner } from 'typeorm';
import { RolUsuario } from '../../comun/enumeraciones/rol-usuario.enum';
import { Etiqueta } from '../../modulos/articulos/entidades/etiqueta.entity';
import { PerfilUsuario } from '../../modulos/usuarios/entidades/perfil-usuario.entity';
import { Usuario } from '../../modulos/usuarios/entidades/usuario.entity';
import { SemillaInicialService } from './semilla-inicial.service';

describe('SemillaInicialService', () => {
  const valoresConfiguracion: Record<string, string> = {
    ADMIN_CORREO: 'admin@ecotruequemocoa.org',
    ADMIN_CONTRASENA: 'AdminMocoa2026*',
    ADMIN_NOMBRE: 'Administrador EcoTrueque Mocoa',
    ADMIN_BARRIO: 'Centro',
    ADMIN_TELEFONO: '3100000000',
    BCRYPT_RONDAS: '4',
    SEMILLA_ADMIN_ACTIVA: 'false',
  };

  let servicio: SemillaInicialService;
  let fuenteDatos: DataSource;
  let queryRunner: QueryRunner;
  let repositorioUsuarios: {
    findOneBy: jest.Mock;
    create: jest.Mock;
    save: jest.Mock;
  };
  let repositorioPerfiles: {
    create: jest.Mock;
    save: jest.Mock;
  };
  let constructorConsulta: {
    insert: jest.Mock;
    into: jest.Mock;
    values: jest.Mock;
    orIgnore: jest.Mock;
    execute: jest.Mock;
  };

  beforeEach(() => {
    repositorioUsuarios = {
      findOneBy: jest.fn().mockResolvedValue(null),
      create: jest.fn((datos) => datos),
      save: jest.fn(async (usuario) => ({ ...usuario, id: 'usuario-1' })),
    };
    repositorioPerfiles = {
      create: jest.fn((datos) => datos),
      save: jest.fn().mockResolvedValue(undefined),
    };
    constructorConsulta = {
      insert: jest.fn().mockReturnThis(),
      into: jest.fn().mockReturnThis(),
      values: jest.fn().mockReturnThis(),
      orIgnore: jest.fn().mockReturnThis(),
      execute: jest.fn().mockResolvedValue({}),
    };

    const manager = {
      getRepository: jest.fn((entidad: unknown) =>
        entidad === Usuario ? repositorioUsuarios : repositorioPerfiles,
      ),
      createQueryBuilder: jest.fn(() => constructorConsulta),
    };
    queryRunner = {
      manager,
      connect: jest.fn().mockResolvedValue(undefined),
      startTransaction: jest.fn().mockResolvedValue(undefined),
      commitTransaction: jest.fn().mockResolvedValue(undefined),
      rollbackTransaction: jest.fn().mockResolvedValue(undefined),
      release: jest.fn().mockResolvedValue(undefined),
    } as unknown as QueryRunner;
    fuenteDatos = {
      createQueryRunner: jest.fn(() => queryRunner),
    } as unknown as DataSource;

    const configuracion = {
      get: jest.fn((clave: string) => valoresConfiguracion[clave]),
      getOrThrow: jest.fn((clave: string) => {
        const valor = valoresConfiguracion[clave];
        if (valor === undefined) {
          throw new Error(`Falta ${clave}`);
        }
        return valor;
      }),
    } as unknown as ConfigService;
    servicio = new SemillaInicialService(fuenteDatos, configuracion);
  });

  it('crea el administrador y las etiquetas dentro de una transacción', async () => {
    await servicio.ejecutarSemilla();

    const datosAdministrador = repositorioUsuarios.create.mock.calls[0][0];
    expect(datosAdministrador).toMatchObject({
      correo: 'admin@ecotruequemocoa.org',
      rol: RolUsuario.ADMIN,
      activo: true,
    });
    expect(
      await bcrypt.compare(
        valoresConfiguracion.ADMIN_CONTRASENA,
        datosAdministrador.contrasenaHash,
      ),
    ).toBe(true);
    expect(repositorioPerfiles.create).toHaveBeenCalledWith({
      usuario: expect.objectContaining({ id: 'usuario-1' }),
      nombreCompleto: 'Administrador EcoTrueque Mocoa',
      barrio: 'Centro',
      telefono: '3100000000',
    });
    expect(constructorConsulta.into).toHaveBeenCalledWith(Etiqueta);
    expect(constructorConsulta.values).toHaveBeenCalledWith(
      expect.arrayContaining([
        { nombre: 'Útiles Escolares', slug: 'utiles-escolares' },
        { nombre: 'Ropa Infantil', slug: 'ropa-infantil' },
        { nombre: 'Reciclaje Limpio', slug: 'reciclaje-limpio' },
        { nombre: 'Insumos Agrícolas', slug: 'insumos-agricolas' },
        { nombre: 'Hogar', slug: 'hogar' },
        { nombre: 'Libros', slug: 'libros' },
      ]),
    );
    expect(constructorConsulta.orIgnore).toHaveBeenCalled();
    expect(queryRunner.commitTransaction).toHaveBeenCalled();
    expect(queryRunner.release).toHaveBeenCalled();
  });

  it('omite un administrador existente y conserva la inserción idempotente de etiquetas', async () => {
    repositorioUsuarios.findOneBy.mockResolvedValue({
      id: 'usuario-existente',
      correo: 'admin@ecotruequemocoa.org',
    });

    await servicio.ejecutarSemilla();

    expect(repositorioUsuarios.create).not.toHaveBeenCalled();
    expect(repositorioUsuarios.save).not.toHaveBeenCalled();
    expect(repositorioPerfiles.save).not.toHaveBeenCalled();
    expect(constructorConsulta.orIgnore).toHaveBeenCalled();
    expect(queryRunner.commitTransaction).toHaveBeenCalled();
  });

  it('revierte y libera el QueryRunner si la semilla falla', async () => {
    const error = new Error('fallo de persistencia');
    repositorioUsuarios.findOneBy.mockRejectedValue(error);

    await expect(servicio.ejecutarSemilla()).rejects.toBe(error);

    expect(queryRunner.rollbackTransaction).toHaveBeenCalled();
    expect(queryRunner.commitTransaction).not.toHaveBeenCalled();
    expect(queryRunner.release).toHaveBeenCalled();
  });

  it('no ejecuta la semilla automática si está desactivada', async () => {
    const ejecutarSemilla = jest.spyOn(servicio, 'ejecutarSemilla');

    await servicio.onApplicationBootstrap();

    expect(ejecutarSemilla).not.toHaveBeenCalled();
  });
});

import * as bcrypt from 'bcrypt';
import { existsSync, realpathSync } from 'node:fs';
import { basename, isAbsolute, relative, resolve, sep } from 'node:path';
import { Etiqueta } from '../../modulos/articulos/entidades/etiqueta.entity';
import { PerfilUsuario } from '../../modulos/usuarios/entidades/perfil-usuario.entity';
import { Usuario } from '../../modulos/usuarios/entidades/usuario.entity';
import { RolUsuario } from '../../comun/enumeraciones/rol-usuario.enum';
import { verificarBasePruebasAislada } from '../seguridad-pruebas.util';

const etiquetasIniciales: Pick<Etiqueta, 'nombre' | 'slug'>[] = [
  { nombre: 'Alimentos', slug: 'alimentos' },
  { nombre: 'Electrónica', slug: 'electronica' },
  { nombre: 'Hogar', slug: 'hogar' },
  { nombre: 'Herramientas', slug: 'herramientas' },
  { nombre: 'Libros', slug: 'libros' },
  { nombre: 'Ropa', slug: 'ropa' },
  { nombre: 'Servicios', slug: 'servicios' },
  { nombre: 'Juguetes', slug: 'juguetes' },
];

function variableRequerida(nombre: string): string {
  const valor = process.env[nombre];
  if (!valor) {
    throw new Error(
      `Para crear el administrador inicial debes definir ${nombre}.`,
    );
  }
  return valor;
}

async function sembrar(): Promise<void> {
  if (process.env.NODE_ENV === 'test') {
    const archivoEntorno = process.env.TEST_ENV_FILE;
    if (
      !archivoEntorno ||
      !isAbsolute(archivoEntorno) ||
      basename(archivoEntorno) !== 'api-test.env' ||
      !existsSync(archivoEntorno)
    ) {
      throw new Error(
        'La semilla de pruebas requiere el archivo privado api-test.env mediante TEST_ENV_FILE.',
      );
    }
    const rutaRealEntorno = realpathSync(archivoEntorno);
    const rutaRelativa = relative(resolve(process.cwd()), rutaRealEntorno);
    if (rutaRelativa === '' || !rutaRelativa.startsWith(`..${sep}`)) {
      throw new Error(
        'TEST_ENV_FILE debe estar fuera del repositorio para la semilla de pruebas.',
      );
    }
    if (process.env.SEMILLA_ADMIN_ACTIVA !== 'true') {
      throw new Error(
        'La semilla de pruebas requiere SEMILLA_ADMIN_ACTIVA=true solo durante su ejecución.',
      );
    }
  }

  const { default: fuenteDatos } = await import('../fuente-datos');
  await fuenteDatos.initialize();

  try {
    if (process.env.NODE_ENV === 'test') {
      await verificarBasePruebasAislada(
        fuenteDatos,
        process.env,
        true,
      );
    }

    await fuenteDatos.transaction(async (gestor) => {
      await gestor
        .createQueryBuilder()
        .insert()
        .into(Etiqueta)
        .values(etiquetasIniciales)
        .orIgnore()
        .execute();

      if (process.env.SEMILLA_ADMIN_ACTIVA !== 'true') {
        console.info(
          'La semilla de administrador está desactivada; se insertaron las etiquetas.',
        );
        return;
      }

      const correo = variableRequerida('ADMIN_CORREO').trim().toLowerCase();
      const administradorRepo = gestor.getRepository(Usuario);
      let administrador = await administradorRepo.findOneBy({ correo });

      if (!administrador) {
        const rondas = Number(process.env.BCRYPT_RONDAS || 10);
        if (!Number.isInteger(rondas) || rondas < 4 || rondas > 15) {
          throw new Error('BCRYPT_RONDAS debe estar entre 4 y 15.');
        }

        const contrasenaHash = await bcrypt.hash(
          variableRequerida('ADMIN_CONTRASENA'),
          rondas,
        );
        administrador = administradorRepo.create({
          correo,
          contrasenaHash,
          nombre: variableRequerida('ADMIN_NOMBRE'),
          barrio: variableRequerida('ADMIN_BARRIO'),
          telefono: process.env.ADMIN_TELEFONO || null,
          rol: RolUsuario.ADMINISTRADOR,
          activo: true,
        });
        administrador = await administradorRepo.save(administrador);
        console.info('Administrador inicial creado.');
      } else {
        if (administrador.rol !== RolUsuario.ADMINISTRADOR) {
          throw new Error(
            'El correo configurado ya pertenece a un usuario que no tiene rol administrador.',
          );
        }
        console.info('El administrador inicial ya existe; no se modificó.');
      }

      const perfilRepo = gestor.getRepository(PerfilUsuario);
      const perfil = await perfilRepo.findOne({
        where: { usuario: { id: administrador.id } },
      });

      if (!perfil) {
        await perfilRepo.save(
          perfilRepo.create({
            usuario: administrador,
            biografia: null,
            fotoUrl: null,
          }),
        );
      }
    });

    if (process.env.NODE_ENV === 'test') {
      const correo = variableRequerida('ADMIN_CORREO').trim().toLowerCase();
      const administrador = await fuenteDatos
        .getRepository(Usuario)
        .findOneBy({ correo });
      if (!administrador || administrador.rol !== RolUsuario.ADMINISTRADOR) {
        throw new Error(
          'No se pudo verificar el administrador de pruebas después de la semilla.',
        );
      }
      const perfil = await fuenteDatos.getRepository(PerfilUsuario).findOne({
        where: { usuario: { id: administrador.id } },
      });
      if (!perfil) {
        throw new Error(
          'No se pudo verificar el perfil del administrador de pruebas.',
        );
      }
      console.info('Administrador y perfil de pruebas verificados.');
    }
  } finally {
    await fuenteDatos.destroy();
  }
}

void sembrar().catch((error: unknown) => {
  console.error(
    'Falló la semilla inicial de EcoTrueque Mocoa.',
    error instanceof Error ? error.message : 'Error no especificado.',
  );
  process.exitCode = 1;
});

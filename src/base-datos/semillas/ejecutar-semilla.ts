import * as bcrypt from 'bcrypt';
import fuenteDatos from '../fuente-datos';
import { Etiqueta } from '../../modulos/articulos/entidades/etiqueta.entity';
import { PerfilUsuario } from '../../modulos/usuarios/entidades/perfil-usuario.entity';
import { Usuario } from '../../modulos/usuarios/entidades/usuario.entity';
import { RolUsuario } from '../../comun/enumeraciones/rol-usuario.enum';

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
  await fuenteDatos.initialize();

  try {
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
        console.info(`Administrador inicial creado: ${correo}`);
      } else {
        if (administrador.rol !== RolUsuario.ADMINISTRADOR) {
          throw new Error(
            `El correo ${correo} ya pertenece a un usuario que no tiene rol administrador.`,
          );
        }
        console.info(`El administrador ${correo} ya existe; no se modificó.`);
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
  } finally {
    await fuenteDatos.destroy();
  }
}

void sembrar().catch((error: unknown) => {
  console.error('Falló la semilla inicial de EcoTrueque Mocoa.', error);
  process.exitCode = 1;
});

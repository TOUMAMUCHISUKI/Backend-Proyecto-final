import { config } from 'dotenv';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { DataSource } from 'typeorm';
import { Acopio } from '../modulos/acopios/entidades/acopio.entity';
import { Donacion } from '../modulos/acopios/entidades/donacion.entity';
import { Articulo } from '../modulos/articulos/entidades/articulo.entity';
import { Etiqueta } from '../modulos/articulos/entidades/etiqueta.entity';
import { Intercambio } from '../modulos/intercambios/entidades/intercambio.entity';
import { Notificacion } from '../modulos/notificaciones/entidades/notificacion.entity';
import { PerfilUsuario } from '../modulos/usuarios/entidades/perfil-usuario.entity';
import { Usuario } from '../modulos/usuarios/entidades/usuario.entity';
import { validarConfiguracion } from '../configuracion/esquema-configuracion';

config({
  path:
    process.env.NODE_ENV === 'test'
      ? (process.env.TEST_ENV_FILE ?? '.env.test')
      : '.env',
});
validarConfiguracion();

function variableRequerida(nombre: string): string {
  const valor = process.env[nombre];
  if (!valor) {
    throw new Error(`Falta configurar la variable de entorno ${nombre}.`);
  }
  return valor;
}

const puerto = Number(process.env.BD_PUERTO || 3306);
if (!Number.isInteger(puerto) || puerto < 1 || puerto > 65535) {
  throw new Error('BD_PUERTO debe ser un puerto válido.');
}

const host = variableRequerida('BD_HOST');
const caTls =
  process.env.NODE_ENV === 'test' ? process.env.BD_TLS_CA : undefined;

if (caTls && host !== 'localhost') {
  throw new Error(
    'BD_HOST debe ser localhost al validar la identidad TLS de pruebas.',
  );
}

const fuenteDatos = new DataSource({
  type: 'mysql',
  host,
  port: puerto,
  username: variableRequerida('BD_USUARIO'),
  password: process.env.BD_CONTRASENA || '',
  database: variableRequerida('BD_NOMBRE'),
  entities: [
    Usuario,
    PerfilUsuario,
    Articulo,
    Etiqueta,
    Intercambio,
    Acopio,
    Donacion,
    Notificacion,
  ],
  migrations: [join(__dirname, 'migraciones', '*{.ts,.js}')],
  migrationsTableName: 'migraciones_typeorm',
  migrationsRun: false,
  dropSchema: false,
  synchronize: false,
  logging: process.env.BD_LOGS === 'true',
  ssl: caTls
    ? {
        ca: readFileSync(caTls),
        rejectUnauthorized: true,
        verifyIdentity: true,
      }
    : undefined,
  extra: {
    connectionLimit: Number(process.env.BD_POOL_LIMITE || 10),
  },
});

export default fuenteDatos;

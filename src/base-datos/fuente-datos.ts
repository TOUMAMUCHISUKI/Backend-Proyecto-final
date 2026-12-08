import { config } from 'dotenv';
import { DataSource } from 'typeorm';
import { ENTIDADES_TYPEORM } from './entidades-typeorm';
import { obtenerArchivosEntorno } from '../configuracion/archivos-entorno';
import { validarEntorno } from '../configuracion/esquema-entorno';

config({
  path: obtenerArchivosEntorno(),
});
validarEntorno();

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

export const fuenteDatos = new DataSource({
  type: 'mysql',
  host: variableRequerida('BD_HOST'),
  port: puerto,
  username: variableRequerida('BD_USUARIO'),
  password: process.env.BD_CONTRASENA || '',
  database: variableRequerida('BD_NOMBRE'),
  entities: ENTIDADES_TYPEORM,
  migrations: ['src/base-datos/migraciones/*{.ts,.js}'],
  migrationsTableName: 'migraciones_typeorm',
  synchronize: false,
  logging: process.env.BD_LOGS === 'true',
  extra: {
    connectionLimit: Number(process.env.BD_POOL_LIMITE || 10),
  },
});

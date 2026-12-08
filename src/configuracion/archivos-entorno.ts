import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parse } from 'dotenv';

export function obtenerArchivosEntorno(
  entornoProceso = process.env.NODE_ENV,
  directorioTrabajo = process.cwd(),
): string[] {
  const archivoBase = resolve(directorioTrabajo, '.env');
  const entornoArchivo = existsSync(archivoBase)
    ? parse(readFileSync(archivoBase, 'utf8')).NODE_ENV
    : undefined;
  const entorno = entornoProceso || entornoArchivo || 'development';

  return [resolve(directorioTrabajo, `.env.${entorno}`), archivoBase];
}

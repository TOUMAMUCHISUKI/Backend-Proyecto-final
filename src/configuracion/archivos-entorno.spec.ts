import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { obtenerArchivosEntorno } from './archivos-entorno';

describe('obtenerArchivosEntorno', () => {
  let directorioTemporal: string;

  beforeEach(() => {
    directorioTemporal = mkdtempSync(join(tmpdir(), 'ecotrueque-entorno-'));
  });

  afterEach(() => {
    rmSync(directorioTemporal, { recursive: true, force: true });
  });

  it('usa NODE_ENV de .env cuando no viene definido por el proceso', () => {
    writeFileSync(
      join(directorioTemporal, '.env'),
      'NODE_ENV=test\n',
      'utf8',
    );
    const entornoOriginal = process.env.NODE_ENV;
    delete process.env.NODE_ENV;

    try {
      expect(obtenerArchivosEntorno(undefined, directorioTemporal)).toEqual([
        resolve(directorioTemporal, '.env.test'),
        resolve(directorioTemporal, '.env'),
      ]);
    } finally {
      if (entornoOriginal === undefined) {
        delete process.env.NODE_ENV;
      } else {
        process.env.NODE_ENV = entornoOriginal;
      }
    }
  });

  it('prioriza NODE_ENV del proceso y conserva .env como respaldo', () => {
    writeFileSync(
      join(directorioTemporal, '.env'),
      'NODE_ENV=development\n',
      'utf8',
    );

    expect(
      obtenerArchivosEntorno('production', directorioTemporal),
    ).toEqual([
      resolve(directorioTemporal, '.env.production'),
      resolve(directorioTemporal, '.env'),
    ]);
  });
});

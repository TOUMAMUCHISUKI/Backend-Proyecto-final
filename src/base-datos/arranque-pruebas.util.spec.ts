import { mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DataSource } from 'typeorm';
import {
  cargarEntornoPrivadoPruebas,
  verificarBasePruebasAntesDeArranque,
} from './arranque-pruebas.util';

function entornoPruebas(): NodeJS.ProcessEnv {
  return {
    NODE_ENV: 'test',
    TEST_ENV_FILE: '/private/api-test.env',
    BD_HOST: 'localhost',
    BD_PUERTO: '3307',
    BD_NOMBRE: 'ecotrueque_test',
    BD_USUARIO: 'ecotrueque_test',
    BD_SINCRONIZAR: 'false',
    SEMILLA_ADMIN_ACTIVA: 'false',
    CORREO_ACTIVO: 'false',
    BD_TLS_CA: '/private/tls/ca.pem',
  };
}

describe('arranque seguro de pruebas', () => {
  it.each([
    ['host remoto', { BD_HOST: 'db.example.invalid' }],
    ['puerto distinto', { BD_PUERTO: '3306' }],
    ['base distinta', { BD_NOMBRE: 'ecotrueque_mocoa' }],
    ['usuario distinto', { BD_USUARIO: 'root' }],
    ['synchronize activo', { BD_SINCRONIZAR: 'true' }],
    ['semilla activa', { SEMILLA_ADMIN_ACTIVA: 'true' }],
    ['correo activo', { CORREO_ACTIVO: 'true' }],
  ])('rechaza %s antes de crear una conexión', async (_caso, cambios) => {
    const crearFuenteDatos = jest.fn();

    await expect(
      verificarBasePruebasAntesDeArranque(
        { ...entornoPruebas(), ...cambios },
        crearFuenteDatos,
      ),
    ).rejects.toThrow();

    expect(crearFuenteDatos).not.toHaveBeenCalled();
  });

  it('carga solo la configuración privada y descarta destinos heredados', () => {
    const directorioPrivado = mkdtempSync(
      join(tmpdir(), 'ecotrueque-arranque-test-'),
    );
    try {
      const rutaCa = join(directorioPrivado, 'ca.pem');
      const rutaEntorno = join(directorioPrivado, 'api-test.env');
      writeFileSync(rutaCa, 'CA de prueba');
      writeFileSync(
        rutaEntorno,
        [
          'URL_BASE=http://127.0.0.1:3100',
          'CORS_ORIGENES=http://127.0.0.1:3100',
          'BD_HOST=localhost',
          'BD_PUERTO=3307',
          'BD_USUARIO=ecotrueque_test',
          'BD_CONTRASENA=',
          'BD_NOMBRE=ecotrueque_test',
          'BD_TLS_CA=' + rutaCa,
          'BD_SINCRONIZAR=false',
          'JWT_SECRETO=solo-pruebas-locales-secreto-placeholder-largo',
          'ADMIN_CORREO=admin@example.com',
          'ADMIN_CONTRASENA=',
          'ADMIN_NOMBRE=Administrador de prueba',
          'ADMIN_BARRIO=Centro',
          'SEMILLA_ADMIN_ACTIVA=false',
          'CORREO_HOST=localhost',
          'CORREO_ACTIVO=false',
          'CORREO_REMITENTE=EcoTrueque <test@example.test>',
        ].join('\n'),
      );
      const variables: NodeJS.ProcessEnv = {
        NODE_ENV: 'test',
        TEST_ENV_FILE: rutaEntorno,
        BD_HOST: 'host-heredado.invalid',
        BD_NOMBRE: 'base-heredada',
        JWT_SECRETO: 'secreto-heredado',
      };

      cargarEntornoPrivadoPruebas(variables, process.cwd());

      expect(variables.BD_HOST).toBe('localhost');
      expect(variables.BD_NOMBRE).toBe('ecotrueque_test');
      expect(variables.BD_PUERTO).toBe('3307');
      expect(variables.TEST_ENV_FILE).toBe(realpathSync(rutaEntorno));
      expect(variables.JWT_SECRETO).toBe(
        'solo-pruebas-locales-secreto-placeholder-largo',
      );
    } finally {
      rmSync(directorioPrivado, { recursive: true, force: true });
    }
  });

  it('rechaza una configuración inválida antes de inicializar TypeORM', async () => {
    const fuenteDatos = {
      initialize: jest.fn(),
      destroy: jest.fn(),
      isInitialized: false,
    } as unknown as DataSource;
    const crearFuenteDatos = jest.fn().mockResolvedValue(fuenteDatos);

    await expect(
      verificarBasePruebasAntesDeArranque(
        { ...entornoPruebas(), BD_NOMBRE: 'base-compartida' },
        crearFuenteDatos,
      ),
    ).rejects.toThrow('BD_NOMBRE debe ser ecotrueque_test.');

    expect(crearFuenteDatos).not.toHaveBeenCalled();
    expect(fuenteDatos.initialize).not.toHaveBeenCalled();
  });
});

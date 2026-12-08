import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'dotenv';
import { esquemaConfiguracion } from './esquema-configuracion';

const entornoBase = {
  NODE_ENV: 'test',
  URL_BASE: 'http://localhost:3001',
  CORS_ORIGENES: 'http://localhost:3001',
  BD_HOST: 'localhost',
  BD_USUARIO: 'root',
  BD_CONTRASENA: '',
  BD_NOMBRE: 'ecotrueque_mocoa_test',
  JWT_SECRETO: 'clave_de_prueba_local_sin_uso_en_produccion',
  ADMIN_CORREO: 'admin@ecotruequemocoa.org',
  ADMIN_CONTRASENA: '',
  ADMIN_NOMBRE: 'Administrador EcoTrueque Mocoa',
  ADMIN_BARRIO: 'Centro',
  CORREO_HOST: 'localhost',
  CORREO_REMITENTE: 'EcoTrueque <no-reply@example.org>',
};

describe('esquemaConfiguracion', () => {
  it.each(['.env.example', '.env.development', '.env.test'])(
    'valida la configuración documentada en %s',
    (archivo) => {
      const valores = parse(
        readFileSync(join(process.cwd(), archivo), 'utf8'),
      );

      expect(esquemaConfiguracion.validate(valores).error).toBeUndefined();
    },
  );

  it('acepta los valores locales cuando la semilla de administrador está apagada', () => {
    const resultado = esquemaConfiguracion.validate({
      ...entornoBase,
      SEMILLA_ADMIN_ACTIVA: false,
    });

    expect(resultado.error).toBeUndefined();
  });

  it('rechaza CORS con comodín', () => {
    const resultado = esquemaConfiguracion.validate({
      ...entornoBase,
      CORS_ORIGENES: '*',
      SEMILLA_ADMIN_ACTIVA: false,
    });

    expect(resultado.error).toBeDefined();
  });

  it('rechaza valores CORS que no sean orígenes HTTP o HTTPS', () => {
    const resultado = esquemaConfiguracion.validate({
      ...entornoBase,
      CORS_ORIGENES: 'file://local',
      SEMILLA_ADMIN_ACTIVA: false,
    });

    expect(resultado.error).toBeDefined();
  });

  it('exige una contraseña no vacía cuando se activa la semilla de administrador', () => {
    const resultado = esquemaConfiguracion.validate({
      ...entornoBase,
      SEMILLA_ADMIN_ACTIVA: true,
    });

    expect(resultado.error).toBeDefined();
  });

  it('acepta una contraseña simple para la semilla de administrador', () => {
    const resultado = esquemaConfiguracion.validate({
      ...entornoBase,
      SEMILLA_ADMIN_ACTIVA: true,
      ADMIN_CONTRASENA: 'clave123',
    });

    expect(resultado.error).toBeUndefined();
  });

  it('rechaza una contraseña vacía cuando se activa la semilla', () => {
    const resultado = esquemaConfiguracion.validate({
      ...entornoBase,
      SEMILLA_ADMIN_ACTIVA: true,
      ADMIN_CONTRASENA: '',
    });

    expect(resultado.error).toBeDefined();
  });
});

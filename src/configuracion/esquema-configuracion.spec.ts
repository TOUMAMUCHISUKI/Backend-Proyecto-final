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

  it('permite configurar la CA TLS solo en el entorno de pruebas', () => {
    const resultado = esquemaConfiguracion.validate({
      ...entornoBase,
      BD_TLS_CA: '/ruta/privada/ca.pem',
      SEMILLA_ADMIN_ACTIVA: false,
    });

    expect(resultado.error).toBeUndefined();
  });

  it('rechaza configurar la CA TLS fuera del entorno de pruebas', () => {
    const resultado = esquemaConfiguracion.validate({
      ...entornoBase,
      NODE_ENV: 'development',
      BD_TLS_CA: '/ruta/privada/ca.pem',
      SEMILLA_ADMIN_ACTIVA: false,
    });

    expect(resultado.error).toBeDefined();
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

  it('exige una contraseña de al menos seis caracteres cuando se activa la semilla', () => {
    const resultado = esquemaConfiguracion.validate({
      ...entornoBase,
      SEMILLA_ADMIN_ACTIVA: true,
    });

    expect(resultado.error).toBeDefined();
  });

  it('rechaza una contraseña de administrador menor a seis caracteres', () => {
    const resultado = esquemaConfiguracion.validate({
      ...entornoBase,
      SEMILLA_ADMIN_ACTIVA: true,
      ADMIN_CONTRASENA: 'abc12',
    });

    expect(resultado.error).toBeDefined();
  });

  it('acepta una contraseña de al menos seis caracteres para la semilla inicial', () => {
    const resultado = esquemaConfiguracion.validate({
      ...entornoBase,
      SEMILLA_ADMIN_ACTIVA: true,
      ADMIN_CONTRASENA: 'Clave1',
    });

    expect(resultado.error).toBeUndefined();
  });
});

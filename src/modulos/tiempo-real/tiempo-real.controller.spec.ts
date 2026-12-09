import { ConfigService } from '@nestjs/config';
import { TiempoRealController } from './tiempo-real.controller';

describe('TiempoRealController', () => {
  it('solo autoriza escrituras con configuración aislada de pruebas', () => {
    const configuracion = {
      get: (clave: string) =>
        ({
          NODE_ENV: 'test',
          WS_TEST_WRITE_ENABLED: true,
          BD_HOST: '127.0.0.1',
          BD_NOMBRE: 'ecotrueque_local_test',
          BD_USUARIO: 'ecotrueque_test',
          BD_SINCRONIZAR: false,
          SEMILLA_ADMIN_ACTIVA: false,
          CORREO_ACTIVO: false,
          ADMIN_CORREO: 'admin@example.test',
          ADMIN_CONTRASENA: 'clave-de-prueba',
        })[clave],
    } as unknown as ConfigService;
    const controller = new TiempoRealController(configuracion);

    expect(controller.verificarSeguridadPruebasEscritura()).toEqual({
      escrituraSegura: true,
    });
  });

  it.each([
    { NODE_ENV: 'development', BD_HOST: '127.0.0.1' },
    { NODE_ENV: 'test', BD_HOST: 'railway.example.net' },
    { NODE_ENV: 'test', BD_HOST: '127.0.0.1', BD_NOMBRE: 'compartida' },
    { NODE_ENV: 'test', BD_HOST: '127.0.0.1', BD_NOMBRE: 'mocoa_test', BD_USUARIO: 'root' },
    { NODE_ENV: 'test', BD_HOST: '127.0.0.1', BD_NOMBRE: 'mocoa_test', BD_USUARIO: 'mocoa_test', BD_SINCRONIZAR: true },
  ])('rechaza configuración insegura %#', (cambios) => {
    const valores: Record<string, unknown> = {
      NODE_ENV: 'test',
      WS_TEST_WRITE_ENABLED: true,
      BD_HOST: '127.0.0.1',
      BD_NOMBRE: 'mocoa_test',
      BD_USUARIO: 'mocoa_test',
      BD_SINCRONIZAR: false,
      SEMILLA_ADMIN_ACTIVA: false,
      CORREO_ACTIVO: false,
      ADMIN_CORREO: 'admin@example.test',
      ADMIN_CONTRASENA: 'clave-de-prueba',
    };
    Object.assign(valores, cambios);
    const controller = new TiempoRealController({
      get: (clave: string) => valores[clave],
    } as unknown as ConfigService);

    expect(controller.verificarSeguridadPruebasEscritura()).toEqual({
      escrituraSegura: false,
    });
  });
});

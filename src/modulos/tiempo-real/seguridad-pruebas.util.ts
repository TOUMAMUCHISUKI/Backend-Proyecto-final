type ConfiguracionLectura = { get: (clave: string) => unknown };

function leer(configuracion: ConfiguracionLectura, clave: string): unknown {
  return configuracion.get(clave);
}

function esVerdadero(valor: unknown): boolean {
  return valor === true || valor === 'true';
}

export function esEntornoPruebaEscrituraSeguro(
  configuracion: ConfiguracionLectura,
): boolean {
  const host = String(leer(configuracion, 'BD_HOST') ?? '').toLowerCase();
  const nombreBaseDatos = String(
    leer(configuracion, 'BD_NOMBRE') ?? '',
  ).toLowerCase();
  const usuarioBaseDatos = String(
    leer(configuracion, 'BD_USUARIO') ?? '',
  ).toLowerCase();

  return (
    leer(configuracion, 'NODE_ENV') === 'test' &&
    esVerdadero(leer(configuracion, 'WS_TEST_WRITE_ENABLED')) &&
    ['localhost', '127.0.0.1', '::1', '[::1]'].includes(host) &&
    /^[a-z0-9_]+_test$/.test(nombreBaseDatos) &&
    /^[a-z0-9_]+_test$/.test(usuarioBaseDatos) &&
    !esVerdadero(leer(configuracion, 'BD_SINCRONIZAR')) &&
    !esVerdadero(leer(configuracion, 'SEMILLA_ADMIN_ACTIVA')) &&
    !esVerdadero(leer(configuracion, 'CORREO_ACTIVO')) &&
    Boolean(leer(configuracion, 'ADMIN_CORREO')) &&
    Boolean(leer(configuracion, 'ADMIN_CONTRASENA'))
  );
}

import { realpathSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

type OpcionesFuentePruebas = {
  host?: unknown;
  port?: unknown;
  database?: unknown;
  username?: unknown;
  synchronize?: unknown;
  migrationsRun?: unknown;
  dropSchema?: unknown;
  ssl?: unknown;
};

type FuentePruebas = {
  options: OpcionesFuentePruebas;
  query: (consulta: string) => Promise<unknown>;
};

type VariablesPruebas = Record<string, string | undefined>;

function esRegistro(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor);
}

function exigir(condicion: unknown, mensaje: string): asserts condicion {
  if (!condicion) {
    throw new Error(`Verificación de base de pruebas fallida: ${mensaje}`);
  }
}

function exigirFilas(valor: unknown, consulta: string): Record<string, unknown>[] {
  exigir(Array.isArray(valor), `resultado de lectura inesperado (${consulta}).`);
  exigir(
    valor.every(esRegistro),
    `filas de lectura inesperadas (${consulta}).`,
  );
  return valor;
}

export async function verificarBasePruebasAislada(
  fuente: FuentePruebas,
  variables: VariablesPruebas,
  semillaAdminActiva: boolean,
): Promise<void> {
  const opciones = fuente.options;
  exigir(variables.NODE_ENV === 'test', 'NODE_ENV debe ser test.');
  exigir(variables.TEST_ENV_FILE, 'TEST_ENV_FILE es obligatorio.');
  exigir(opciones.host === 'localhost', 'el host debe ser localhost.');
  exigir(Number(opciones.port) === 3307, 'el puerto debe ser 3307.');
  exigir(
    opciones.database === 'ecotrueque_test',
    'la base debe ser ecotrueque_test.',
  );
  exigir(
    opciones.username === 'ecotrueque_test',
    'el usuario debe ser ecotrueque_test.',
  );
  exigir(variables.BD_HOST === 'localhost', 'BD_HOST debe ser localhost.');
  exigir(variables.BD_PUERTO === '3307', 'BD_PUERTO debe ser 3307.');
  exigir(
    variables.BD_NOMBRE === 'ecotrueque_test',
    'BD_NOMBRE debe ser ecotrueque_test.',
  );
  exigir(
    variables.BD_USUARIO === 'ecotrueque_test',
    'BD_USUARIO debe ser ecotrueque_test.',
  );
  exigir(
    variables.BD_SINCRONIZAR === 'false' &&
      opciones.synchronize === false,
    'synchronize debe estar desactivado.',
  );
  exigir(
    opciones.migrationsRun === false,
    'migrationsRun debe estar desactivado.',
  );
  exigir(opciones.dropSchema === false, 'dropSchema debe estar desactivado.');
  exigir(
    variables.SEMILLA_ADMIN_ACTIVA === String(semillaAdminActiva),
    'la bandera de semilla no coincide con la operación autorizada.',
  );
  exigir(variables.CORREO_ACTIVO === 'false', 'el correo debe estar desactivado.');

  const rutaCa = variables.BD_TLS_CA;
  exigir(rutaCa, 'falta la CA TLS privada.');
  const tls = opciones.ssl;
  exigir(esRegistro(tls), 'TLS debe estar configurado con opciones estrictas.');
  exigir(
    tls.rejectUnauthorized === true && tls.verifyIdentity === true,
    'TLS debe validar la cadena y la identidad del servidor.',
  );
  exigir(
    Buffer.isBuffer(tls.ca) || typeof tls.ca === 'string',
    'la CA TLS debe estar configurada.',
  );

  const identidadFilas = exigirFilas(
    await fuente.query(
      'SELECT 1 AS lectura, DATABASE() AS base, CURRENT_USER() AS usuario, @@port AS puerto, @@datadir AS datadir',
    ),
    'identidad',
  );
  const identidad = identidadFilas[0];
  exigir(identidad, 'no se recibió la identidad del servidor.');
  exigir(Number(identidad.lectura) === 1, 'SELECT 1 falló.');
  exigir(identidad.base === 'ecotrueque_test', 'la base conectada no coincide.');
  exigir(
    typeof identidad.usuario === 'string' &&
      identidad.usuario.startsWith('ecotrueque_test@'),
    'el usuario conectado no coincide.',
  );
  exigir(Number(identidad.puerto) === 3307, 'el servidor no escucha en 3307.');

  let datadirEsperado: string;
  let datadirServidor: string;
  try {
    datadirEsperado = realpathSync(dirname(realpathSync(rutaCa)));
    datadirServidor = realpathSync(String(identidad.datadir));
  } catch {
    throw new Error(
      'Verificación de base de pruebas fallida: no se pudo verificar el datadir privado.',
    );
  }
  exigir(
    resolve(datadirServidor) === resolve(datadirEsperado),
    'el datadir no corresponde al directorio privado de la CA.',
  );

  const tlsFilas = exigirFilas(
    await fuente.query("SHOW SESSION STATUS LIKE 'Ssl_cipher'"),
    'TLS',
  );
  exigir(
    typeof tlsFilas[0]?.Value === 'string' &&
      tlsFilas[0].Value.length > 0,
    'la conexión no tiene un cipher TLS activo.',
  );
}

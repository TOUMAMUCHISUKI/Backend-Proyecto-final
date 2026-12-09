import { existsSync, readFileSync, realpathSync } from 'node:fs';
import { basename, isAbsolute, relative, resolve, sep } from 'node:path';
import { parse } from 'dotenv';
import { DataSource } from 'typeorm';
import {
  esquemaConfiguracion,
  validarConfiguracion,
} from '../configuracion/esquema-configuracion';
import { verificarBasePruebasAislada } from './seguridad-pruebas.util';

type VariablesPruebas = NodeJS.ProcessEnv;

function exigir(condicion: unknown, mensaje: string): asserts condicion {
  if (!condicion) {
    throw new Error(`Verificación de arranque de pruebas fallida: ${mensaje}`);
  }
}

function estaFueraDelRepositorio(ruta: string, raizRepositorio: string): boolean {
  const relativa = relative(raizRepositorio, ruta);
  return (
    relativa === '..' ||
    relativa.startsWith(`..${sep}`) ||
    isAbsolute(relativa)
  );
}

function exigirRutaPrivada(
  ruta: string,
  raizRepositorio: string,
  nombreArchivo?: string,
): string {
  exigir(isAbsolute(ruta), 'las rutas privadas deben ser absolutas.');
  if (nombreArchivo) {
    exigir(
      basename(ruta) === nombreArchivo,
      `se requiere el archivo privado ${nombreArchivo}.`,
    );
  }
  exigir(existsSync(ruta), 'no se encontró un archivo privado requerido.');

  let rutaReal: string;
  try {
    rutaReal = realpathSync(ruta);
  } catch {
    throw new Error(
      'Verificación de arranque de pruebas fallida: no se pudo resolver una ruta privada.',
    );
  }
  exigir(
    estaFueraDelRepositorio(rutaReal, raizRepositorio),
    'los archivos privados deben estar fuera del repositorio.',
  );
  return rutaReal;
}

export function validarVariablesArranquePruebas(
  variables: VariablesPruebas,
): void {
  exigir(variables.NODE_ENV === 'test', 'NODE_ENV debe ser test.');
  exigir(
    typeof variables.TEST_ENV_FILE === 'string' &&
      isAbsolute(variables.TEST_ENV_FILE) &&
      basename(variables.TEST_ENV_FILE) === 'api-test.env',
    'TEST_ENV_FILE debe apuntar al archivo privado api-test.env.',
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
    variables.BD_SINCRONIZAR === 'false',
    'BD_SINCRONIZAR debe permanecer desactivado.',
  );
  exigir(
    variables.SEMILLA_ADMIN_ACTIVA === 'false',
    'la semilla de administrador debe permanecer desactivada.',
  );
  exigir(
    variables.CORREO_ACTIVO === 'false',
    'el envío de correo debe permanecer desactivado.',
  );
  exigir(
    typeof variables.BD_TLS_CA === 'string' &&
      isAbsolute(variables.BD_TLS_CA),
    'BD_TLS_CA debe apuntar a la CA privada.',
  );
}

export function cargarEntornoPrivadoPruebas(
  variables: VariablesPruebas = process.env,
  directorioTrabajo = process.cwd(),
): void {
  exigir(variables.NODE_ENV === 'test', 'NODE_ENV debe ser test antes de cargar el entorno.');
  exigir(
    typeof variables.TEST_ENV_FILE === 'string',
    'TEST_ENV_FILE es obligatorio en test.',
  );

  const raizRepositorio = realpathSync(directorioTrabajo);
  const rutaEntorno = exigirRutaPrivada(
    variables.TEST_ENV_FILE,
    raizRepositorio,
    'api-test.env',
  );
  const valoresArchivo = parse(readFileSync(rutaEntorno));
  exigir(
    valoresArchivo.NODE_ENV === undefined ||
      valoresArchivo.NODE_ENV === 'test',
    'el archivo privado debe conservar NODE_ENV=test.',
  );

  const configuracionPrivada: NodeJS.ProcessEnv = {
    ...valoresArchivo,
    NODE_ENV: 'test',
    TEST_ENV_FILE: rutaEntorno,
  };
  validarConfiguracion(configuracionPrivada);
  validarVariablesArranquePruebas(configuracionPrivada);
  exigirRutaPrivada(
    configuracionPrivada.BD_TLS_CA!,
    raizRepositorio,
  );

  const descripcion = esquemaConfiguracion.describe();
  exigir(
    'keys' in descripcion && descripcion.keys,
    'no se pudo determinar el esquema de configuración.',
  );
  for (const nombre of Object.keys(descripcion.keys)) {
    delete variables[nombre];
  }
  Object.assign(variables, configuracionPrivada);
}

export async function verificarBasePruebasAntesDeArranque(
  variables: VariablesPruebas,
  crearFuenteDatos: () => Promise<DataSource>,
): Promise<void> {
  validarVariablesArranquePruebas(variables);

  const fuenteDatos = await crearFuenteDatos();
  let inicializada = false;
  try {
    await fuenteDatos.initialize();
    inicializada = true;
    await verificarBasePruebasAislada(fuenteDatos, variables, false);
  } finally {
    if (inicializada && fuenteDatos.isInitialized) {
      await fuenteDatos.destroy();
    }
  }
}

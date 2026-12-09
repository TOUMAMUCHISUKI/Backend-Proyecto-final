import { config as cargarConfiguracion } from 'dotenv';
import { io, Socket } from 'socket.io-client';
import { esEntornoPruebaEscrituraSeguro } from '../src/modulos/tiempo-real/seguridad-pruebas.util';

type EventoSeguro = {
  mensaje?: string;
  usuario?: { id?: number };
};

const REINTENTO_MS = 10_000;

function fallar(mensaje: string): never {
  console.error(`[FAIL] ${mensaje}`);
  process.exitCode = 1;
  throw new Error(mensaje);
}

function esperarEvento<T>(
  socket: Socket,
  evento: string,
  timeoutMs = REINTENTO_MS,
): Promise<T> {
  return new Promise((resolve, reject) => {
    const temporizador = setTimeout(() => {
      limpiar();
      reject(new Error(`Tiempo agotado esperando ${evento}.`));
    }, timeoutMs);
    const alConectarError = () => {
      limpiar();
      reject(new Error('Falló la conexión WebSocket.'));
    };
    const alEvento = (datos: T) => {
      limpiar();
      resolve(datos);
    };
    const limpiar = () => {
      clearTimeout(temporizador);
      socket.off(evento, alEvento);
      socket.off('connect_error', alConectarError);
    };
    socket.once(evento, alEvento);
    socket.once('connect_error', alConectarError);
  });
}

function validarApiLocal(): URL {
  const valor = process.env.WS_TEST_API_URL;
  if (!valor) {
    fallar('Falta WS_TEST_API_URL; usa una API local de pruebas.');
  }
  let url: URL;
  try {
    url = new URL(valor);
  } catch {
    fallar('WS_TEST_API_URL no es una URL válida.');
  }
  if (
    url.protocol !== 'http:' ||
    !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) ||
    !['', '/'].includes(url.pathname) ||
    url.username ||
    url.password
  ) {
    fallar('La prueba de escritura solo permite una API HTTP local.');
  }
  return url;
}

async function verificarRechazoSinJwt(url: URL): Promise<void> {
  const socket = io(`${url.origin}/tiempo-real`, {
    autoConnect: false,
    auth: {},
    reconnection: false,
    timeout: 5000,
  });
  let conectado = false;
  const rechazo = new Promise<boolean>((resolve) => {
    const temporizador = setTimeout(() => resolve(false), 7000);
    socket.once('connect', () => {
      conectado = true;
    });
    socket.once('error_autenticacion', () => {
      clearTimeout(temporizador);
      resolve(true);
    });
    socket.once('disconnect', (motivo) => {
      if (conectado && motivo === 'io server disconnect') {
        clearTimeout(temporizador);
        resolve(true);
      }
    });
  });
  socket.connect();
  const rechazado = await rechazo;
  socket.disconnect();
  if (!rechazado) fallar('El servidor no rechazó de forma verificable la conexión sin JWT.');
  console.log('[PASS] Rechazo sin JWT');
}

async function ejecutar(): Promise<void> {
  const archivoEntornoPruebas = process.env.TEST_ENV_FILE;
  if (!archivoEntornoPruebas) {
    fallar('Falta TEST_ENV_FILE con la configuración privada de pruebas.');
  }
  const configuracionCargada = cargarConfiguracion({
    path: archivoEntornoPruebas,
    override: false,
  });
  if (configuracionCargada.error) {
    fallar('No fue posible cargar TEST_ENV_FILE.');
  }
  if (
    !esEntornoPruebaEscrituraSeguro({
      get: (clave) => process.env[clave],
    })
  ) {
    fallar(
      'Entorno no autorizado: requiere TEST_ENV_FILE, opt-in explícito y base/usuario de pruebas local.',
    );
  }
  const url = validarApiLocal();
  const api = (ruta: string) => new URL(`/api/v1/${ruta}`, url).toString();

  const salud = await fetch(api('sistema/salud'), {
    signal: AbortSignal.timeout(10_000),
  });
  if (!salud.ok) fallar(`La verificación de salud respondió HTTP ${salud.status}.`);
  const datosSalud = (await salud.json()) as {
    estadoBaseDatos?: string;
  };
  if (datosSalud.estadoBaseDatos !== 'conectada') {
    fallar('La API no confirma una conexión de lectura a la base de pruebas.');
  }
  console.log('[PASS] API y base de pruebas disponibles');

  const seguridad = await fetch(api('tiempo-real/seguridad-pruebas-escritura'), {
    signal: AbortSignal.timeout(10_000),
  });
  if (!seguridad.ok) {
    fallar('La API no ofrece la comprobación de aislamiento; no se ejecutará ningún POST.');
  }
  const estadoSeguridad = (await seguridad.json()) as {
    escrituraSegura?: boolean;
  };
  if (estadoSeguridad.escrituraSegura !== true) {
    fallar('La API no confirmó el aislamiento local de escritura.');
  }

  await verificarRechazoSinJwt(url);

  const correo = process.env.ADMIN_CORREO;
  const contrasena = process.env.ADMIN_CONTRASENA;
  if (!correo || !contrasena) {
    fallar('Faltan credenciales de administrador de pruebas en TEST_ENV_FILE.');
  }
  const inicioSesion = await fetch(api('autenticacion/iniciar-sesion'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ correo, contrasena }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!inicioSesion.ok) {
    fallar(`El inicio de sesión de pruebas respondió HTTP ${inicioSesion.status}.`);
  }
  const sesion = (await inicioSesion.json()) as { tokenAcceso?: string };
  if (!sesion.tokenAcceso) fallar('La API no devolvió un JWT de pruebas.');

  const socket = io(`${url.origin}/tiempo-real`, {
    autoConnect: false,
    auth: { token: sesion.tokenAcceso },
    reconnection: false,
    timeout: 5000,
  });
  try {
    const conexionLista = esperarEvento<EventoSeguro>(
      socket,
      'conexion_lista',
      7000,
    );
    socket.connect();
    const conexion = await conexionLista;
    if (!conexion.usuario?.id) fallar('El evento de conexión no incluyó el usuario autenticado.');
    console.log('[PASS] Handshake JWT válido');

    const salaUnida = new Promise<boolean>((resolve) => {
      socket.timeout(5000).emit(
        'unirse_sala_barrio',
        { barrio: 'Olímpico' },
        (error: Error | null, respuesta?: { sala?: string }) => {
          resolve(!error && respuesta?.sala === 'barrio:olimpico');
        },
      );
    });
    if (!(await salaUnida)) fallar('No fue posible unirse a la sala de barrio de pruebas.');
    console.log('[PASS] Unión a sala por barrio');

    const nuevaJornada = esperarEvento<Record<string, unknown>>(
      socket,
      'nueva_jornada_acopio',
      15_000,
    );
    void nuevaJornada.catch(() => undefined);
    const crearPunto = await fetch(api('acopios/puntos'), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${sesion.tokenAcceso}`,
      },
      body: JSON.stringify({
        nombre: `Punto WS de prueba ${Date.now()}`,
        barrio: 'Olímpico',
        direccionReferencia: 'Entorno local aislado',
        tipoMaterial: 'Plástico',
        capacidadMaximaKg: 20,
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (crearPunto.status !== 201) {
      fallar(`La creación en la base de pruebas respondió HTTP ${crearPunto.status}.`);
    }
    const evento = await nuevaJornada;
    if (!evento.puntoId) fallar('El broadcast no incluyó el identificador del punto.');
    console.log('[PASS] Puente REST → WebSocket Broadcast');
  } finally {
    socket.disconnect();
  }

  console.log('\nChecklist de integración WebSocket:');
  console.log('[PASS] API local con base de datos de pruebas');
  console.log('[PASS] Rechazo sin JWT');
  console.log('[PASS] Handshake JWT válido');
  console.log('[PASS] Unión a sala por barrio');
  console.log('[PASS] Puente REST → WebSocket Broadcast');
}

void ejecutar().catch((error: unknown) => {
  if (process.exitCode !== 1) {
    console.error(
      `[FAIL] ${error instanceof Error ? error.message : 'Falló la prueba WebSocket.'}`,
    );
  }
  process.exitCode = 1;
});

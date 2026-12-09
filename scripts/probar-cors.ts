type ResultadoPreflight = {
  nombre: string;
  correcto: boolean;
  detalle: string;
};

function argumento(nombre: string): string {
  const indice = process.argv.indexOf(nombre);
  const valor = indice >= 0 ? process.argv[indice + 1] : undefined;
  if (!valor || valor.startsWith('--')) {
    throw new Error(`Falta el argumento ${nombre}.`);
  }
  return valor;
}

function validarOrigen(valor: string, nombre: string): string {
  let url: URL;
  try {
    url = new URL(valor);
  } catch {
    throw new Error(`${nombre} debe ser un origen HTTP o HTTPS válido.`);
  }
  if (
    !['http:', 'https:'].includes(url.protocol) ||
    url.origin !== valor ||
    url.username ||
    url.password
  ) {
    throw new Error(`${nombre} debe contener solo el origen, sin ruta ni credenciales.`);
  }
  return url.origin;
}

function validarEndpoint(valor: string): URL {
  let url: URL;
  try {
    url = new URL(valor);
  } catch {
    throw new Error('--endpoint debe ser una URL HTTP local válida.');
  }
  if (
    url.protocol !== 'http:' ||
    !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) ||
    url.username ||
    url.password ||
    url.search ||
    url.hash
  ) {
    throw new Error('La prueba CORS solo permite un endpoint HTTP local.');
  }
  return url;
}

async function verificarPreflight(
  endpoint: URL,
  origen: string,
  debePermitir: boolean,
): Promise<ResultadoPreflight> {
  const respuesta = await fetch(endpoint, {
    method: 'OPTIONS',
    headers: {
      Origin: origen,
      'Access-Control-Request-Method': 'GET',
      'Access-Control-Request-Headers': 'authorization,content-type',
    },
    signal: AbortSignal.timeout(7000),
  });
  const origenPermitido = respuesta.headers.get('access-control-allow-origin');
  const credencialesPermitidas = respuesta.headers.get(
    'access-control-allow-credentials',
  );
  const cabecerasPermitidas = (
    respuesta.headers.get('access-control-allow-headers') ?? ''
  )
    .toLowerCase()
    .split(',')
    .map((cabecera) => cabecera.trim());
  const metodoPermitido = (
    respuesta.headers.get('access-control-allow-methods') ?? ''
  )
    .toUpperCase()
    .split(',')
    .map((metodo) => metodo.trim());

  if (debePermitir) {
    const faltantes: string[] = [];
    if (!respuesta.ok) faltantes.push(`HTTP ${respuesta.status}`);
    if (origenPermitido !== origen) faltantes.push('origen permitido no coincide');
    if (credencialesPermitidas !== 'true') {
      faltantes.push('credenciales no habilitadas');
    }
    if (!cabecerasPermitidas.includes('authorization')) {
      faltantes.push('Authorization no permitida');
    }
    if (!cabecerasPermitidas.includes('content-type')) {
      faltantes.push('Content-Type no permitida');
    }
    if (!metodoPermitido.includes('GET')) faltantes.push('GET no permitido');

    return {
      nombre: 'Origen configurado',
      correcto: faltantes.length === 0,
      detalle:
        faltantes.length === 0
          ? `${origen} aceptado con credenciales y cabeceras requeridas`
          : faltantes.join('; '),
    };
  }

  const rechazado = respuesta.ok && !origenPermitido;
  return {
    nombre: 'Origen no configurado',
    correcto: rechazado,
    detalle: rechazado
      ? `${origen} no recibió Access-Control-Allow-Origin`
      : !respuesta.ok
        ? `El preflight respondió HTTP ${respuesta.status}`
        : `El servidor también permite ${origenPermitido}`,
  };
}

async function ejecutar(): Promise<void> {
  const endpoint = validarEndpoint(argumento('--endpoint'));
  const origenPermitido = validarOrigen(
    argumento('--permitido'),
    '--permitido',
  );
  const origenRechazado = validarOrigen(
    argumento('--rechazado'),
    '--rechazado',
  );
  if (origenPermitido === origenRechazado) {
    throw new Error('Los orígenes permitido y rechazado deben ser distintos.');
  }

  console.info('\nCORS | Verificación de preflight HTTP');
  console.info(`Endpoint: ${endpoint.toString()}`);
  const resultados = [
    await verificarPreflight(endpoint, origenPermitido, true),
    await verificarPreflight(endpoint, origenRechazado, false),
  ];

  for (const resultado of resultados) {
    console.info(
      `[${resultado.correcto ? 'PASS' : 'FAIL'}] ${resultado.nombre}: ${resultado.detalle}`,
    );
  }

  if (resultados.some((resultado) => !resultado.correcto)) {
    process.exitCode = 1;
  }
}

void ejecutar().catch((error: unknown) => {
  console.error(
    `[FAIL] ${error instanceof Error ? error.message : 'Falló la prueba CORS.'}`,
  );
  process.exitCode = 1;
});

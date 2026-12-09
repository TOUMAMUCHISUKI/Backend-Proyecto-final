# EcoTrueque Mocoa API

Backend NestJS para la Red Comunitaria de Trueque, Donación y Acopio Barrial.
Expone una API REST, documentación OpenAPI/Swagger y comunicación en tiempo real
mediante Socket.IO.

## Despliegue

### Requisitos

- Node.js compatible con NestJS 10 y npm.
- MySQL o MariaDB accesible desde el entorno de ejecución.
- Una base de datos vacía o ya versionada por las migraciones del proyecto.
- Un origen HTTPS para cada frontend que vaya a consumir la API.

### Preparación de producción

1. Crea la base de datos con charset `utf8mb4` y permite conexiones desde el
   entorno del servicio.
2. Configura las variables de entorno en el gestor de secretos del proveedor.
   No subas `.env` ni credenciales al repositorio.
3. En el paso de build/release, instala dependencias, ejecuta las pruebas y
   compila:

   ```sh
   npm ci
   npm test -- --runInBand
   npm run build
   ```

4. Antes de iniciar la nueva versión, ejecuta las migraciones una sola vez desde
   un release job u operación de mantenimiento:

   ```sh
   npm run migracion:ejecutar
   ```

   Este comando usa TypeORM y `ts-node`; el entorno de release debe tener
   disponibles las dependencias de desarrollo. Las migraciones no se ejecutan
   automáticamente al arrancar la API.
5. Si es el primer despliegue, crea el administrador inicial de forma
   controlada:

   ```sh
   npm run semilla:ejecutar
   ```

   La semilla inserta también las etiquetas iniciales. Para crear al
   administrador, habilita `SEMILLA_ADMIN_ACTIVA=true` únicamente durante esa
   ejecución y configura sus datos y una contraseña fuerte. Después vuelve a
   desactivar la variable. Una semilla repetida no cambia la contraseña de un
   administrador existente.
6. Inicia el servicio con:

   ```sh
   node dist/main.js
   ```

   Define `NODE_ENV=production` y `PUERTO` en la plataforma. También puedes
   usar `npm run start:prod` si `cross-env` está disponible en el entorno. El
   artefacto debe incluir `dist/` y `publico/consola-ws.html`.
7. Revisa las URL que imprime el proceso. Por defecto, Swagger está en
   `/documentacion`, la página de diagnóstico en `/consola-ws.html` y la API
   usa el prefijo `/api/v1`.

### Variables importantes

La plantilla completa está en [.env.example](./.env.example). Como mínimo,
configura estos valores en el entorno de producción:

| Grupo | Variables | Uso |
|---|---|---|
| Servidor | `NODE_ENV`, `PUERTO`, `PREFIJO_API`, `URL_BASE` | Entorno, puerto, prefijo y URL pública declarada. `PREFIJO_API` usa `api/v1` por defecto. |
| CORS REST | `CORS_ORIGENES` | Lista separada por comas de orígenes HTTP/HTTPS exactos; no admite `*` ni rutas. |
| MySQL/MariaDB | `BD_HOST`, `BD_PUERTO`, `BD_USUARIO`, `BD_CONTRASENA`, `BD_NOMBRE` | Conexión a la base de datos. |
| Seguridad | `JWT_SECRETO`, `JWT_EXPIRACION`, `BCRYPT_RONDAS` | Firma y duración de JWT y coste de hash de contraseñas. El secreto debe tener al menos 32 caracteres. |
| Administrador inicial | `SEMILLA_ADMIN_ACTIVA`, `ADMIN_CORREO`, `ADMIN_CONTRASENA`, `ADMIN_NOMBRE`, `ADMIN_BARRIO`, `ADMIN_TELEFONO` | Datos de la semilla; el alta administrativa se habilita solo durante la operación inicial. `ADMIN_TELEFONO` es opcional y, si se define, debe tener 10 dígitos. |
| Correo | `CORREO_HOST`, `CORREO_REMITENTE`, `CORREO_ACTIVO` y variables SMTP | Envío de bienvenida, avisos y comprobantes. Si se activa, completa las credenciales SMTP. |

La validación de configuración requiere `URL_BASE`, `CORS_ORIGENES`, datos de
base de datos, JWT, datos del administrador y parámetros base de correo aunque
el envío esté desactivado. Revisa la plantilla y no copies sus valores de
ejemplo a producción.

`BD_SINCRONIZAR` debe permanecer desactivado: el esquema se controla con
migraciones y la aplicación no debe alterar tablas automáticamente en
producción. En caso de que el proveedor de base de datos exija una CA TLS
personalizada, confirma primero la compatibilidad: `BD_TLS_CA` está habilitada
por el esquema actual solo para pruebas.

La migración de teléfono reduce `usuarios.telefono` a 10 dígitos. Antes de
alterar la columna, comprueba los datos existentes y se detiene si encuentra un
valor con otro formato; revisa esos registros manualmente antes de volver a
ejecutarla para evitar truncamientos.

### Verificación del despliegue

- `GET /api/v1/sistema/salud` devuelve `estadoBaseDatos`. La ruta puede responder
  HTTP 200 incluso cuando el campo indique `desconectada`; configura la
  monitorización para revisar el cuerpo, no solo el código HTTP.
- `GET /api/v1/sistema/estadisticas-mocoa` comprueba consultas agregadas.
- `GET /api/v1/sistema/catalogo-tiempo-real` publica el contrato de eventos y
  salas de Socket.IO.
- Swagger: `https://<dominio>/documentacion`.
- Consola WebSocket: `https://<dominio>/consola-ws.html`.
- Namespace Socket.IO: `https://<dominio>/tiempo-real`.

La API REST aplica la lista `CORS_ORIGENES` con credenciales. Socket.IO tiene
una política CORS separada: el gateway actualmente declara `origin: '*'`, aunque
exige JWT para completar el handshake. La prueba `npm run probar:cors` verifica
solo el preflight HTTP REST y está pensada para un endpoint local.

| Interfaz | URL por defecto | Uso |
|---|---|---|
| Swagger UI | `/documentacion` | Explorar y ejecutar rutas REST. |
| Consola WebSocket | `/consola-ws.html` | Probar handshake, salas, chat y eventos. |
| API REST | `/api/v1` | Prefijo por defecto; cambia con `PREFIJO_API`. |
| Socket.IO | `/tiempo-real` | Namespace en tiempo real; comparte host y puerto con la API. |

## Catálogo de rutas REST

Las rutas siguientes usan el prefijo global `PREFIJO_API` (por defecto
`/api/v1`). En Swagger, pulsa **Authorize** y pega el `tokenAcceso` para las
rutas con JWT. `{id}` representa el identificador real del recurso.

### Autenticación

| Método y ruta | Acceso | Propósito |
|---|---|---|
| `POST /autenticacion/registro` | Público | Crea una cuenta y su perfil inicial. El rol siempre empieza como `usuario`. |
| `POST /autenticacion/iniciar-sesion` | Público | Valida credenciales y entrega el JWT con el rol vigente. |
| `GET /autenticacion/perfil-actual` | JWT | Devuelve la identidad asociada al token. |

### Usuarios y roles

| Método y ruta | Acceso | Propósito |
|---|---|---|
| `GET /usuarios/mi-perfil` | JWT | Consulta el perfil propio y reputación. |
| `PATCH /usuarios/mi-perfil` | JWT | Actualiza el perfil propio. El contrato actual requiere `nombreCompleto` y `barrio`; `telefono`, si se envía, debe contener exactamente 10 dígitos. Si omites `telefono` o `biografia`, esos valores se guardan como `null`. |
| `PATCH /usuarios/{id}/rol` | Solo administrador | Asigna `administrador`, `usuario` o `gestor_acopio` al usuario indicado. |

El rol `gestor_acopio` no se obtiene por registro ni por una solicitud
automática. Un administrador lo asigna con `PATCH /usuarios/{id}/rol`. El gestor
puede crear puntos y modificar únicamente los puntos cuyo gestor sea él; al
crear un punto, el creador queda asignado automáticamente. No existe una ruta
independiente para reasignar gestores. Como el rol se incluye en el JWT, el
usuario debe iniciar sesión nuevamente para recibirlo; los tokens anteriores
conservan sus permisos hasta expirar.

### Artículos y etiquetas

| Método y ruta | Acceso | Propósito |
|---|---|---|
| `GET /articulos` | Público | Lista y filtra artículos por página, barrio, tipo, estado, etiqueta o búsqueda. |
| `GET /articulos/etiquetas/catalogo` | Público | Devuelve las etiquetas que pueden usarse en artículos. |
| `POST /articulos/etiquetas` | Solo administrador | Crea una etiqueta para clasificar artículos. |
| `GET /articulos/{id}` | Público | Consulta el detalle de un artículo. |
| `POST /articulos` | JWT | Publica un artículo a nombre del usuario autenticado. |
| `PATCH /articulos/{id}` | Propietario o administrador | Actualiza un artículo disponible. |
| `DELETE /articulos/{id}` | Propietario o administrador | Elimina lógicamente el artículo para conservar el historial. |

Las etiquetas deben existir antes de asociarlas. El borrado lógico conserva
integridad con los intercambios y permite mantener historial.

### Intercambios

| Método y ruta | Acceso | Propósito |
|---|---|---|
| `POST /intercambios` | JWT | Solicita el intercambio de un artículo disponible de otro usuario. |
| `GET /intercambios/mios` | JWT | Lista intercambios propios; admite filtros de estado y tipo. |
| `PATCH /intercambios/{id}/aceptar` | Propietario del artículo | Acepta una solicitud pendiente y reserva el artículo. |
| `PATCH /intercambios/{id}/completar` | Propietario del artículo | Completa el intercambio aceptado y actualiza reputación. |
| `PATCH /intercambios/{id}/cancelar` | Participante | Cancela un intercambio no completado; si estaba aceptado, libera el artículo. |
| `GET /intercambios/{id}/mensajes` | Participante | Consulta los mensajes persistidos del intercambio. |

Las transiciones separan solicitud, aceptación y finalización para controlar la
disponibilidad del artículo. La aceptación bloquea solicitudes pendientes
duplicadas; el propietario es quien acepta y completa.

### Acopios y aportes

| Método y ruta | Acceso | Propósito |
|---|---|---|
| `GET /acopios/puntos` | Público | Lista puntos con filtros de barrio/actividad, paginación, capacidad y ocupación. |
| `POST /acopios/puntos` | Administrador o gestor de acopio | Crea una jornada/punto; el usuario autenticado queda como gestor. |
| `PATCH /acopios/puntos/{id}` | Administrador o gestor propietario | Actualiza datos del punto; un gestor solo puede modificar el suyo. |
| `POST /acopios/puntos/{id}/aportes` | JWT de cualquier rol | Registra un aporte si el punto está activo y conserva capacidad disponible. |

El control de capacidad evita superar el límite y actualiza el acumulado de forma
transaccional. En registros históricos sin capacidad o acumulado conocidos esos
campos permanecen `null`; requieren revisión y no aceptan aportes hasta corregir
los datos. Si la respuesta del aporte informa `comprobanteEnviado: false`, el
aporte ya quedó guardado: no repitas la solicitud.

### Sistema y diagnóstico

| Método y ruta | Acceso | Propósito |
|---|---|---|
| `GET /sistema/salud` | Público | Informa métricas del proceso y estado de conexión de la base de datos. |
| `GET /sistema/estadisticas-mocoa` | Público | Devuelve agregados de usuarios, artículos, intercambios y acopios. |
| `GET /sistema/catalogo-tiempo-real` | Público | Documenta el namespace, autenticación, salas, eventos y consola WebSocket. |
| `GET /tiempo-real/seguridad-pruebas-escritura` | Público, diagnóstico | Indica si el entorno cumple las condiciones aisladas de la prueba de escritura WebSocket; no crea datos. |

## WebSocket / Socket.IO

Socket.IO se conecta al namespace `/tiempo-real` en el mismo host y puerto de la
API. El handshake requiere un JWT. La consola web facilita el inicio de sesión,
la conexión, la unión a salas y la observación de eventos.

| Dirección | Evento | Motivo |
|---|---|---|
| Cliente → servidor | `unirse_sala_intercambio` | Entra a `intercambio:{id}`; solo se admite a participantes. |
| Cliente → servidor | `unirse_sala_barrio` | Entra a `barrio:{slug}` para recibir publicaciones del barrio. |
| Cliente → servidor | `enviar_mensaje` | Persiste y difunde un mensaje de hasta 500 caracteres al intercambio. |
| Servidor → cliente | `conexion_lista`, `error_autenticacion` | Confirma o rechaza el handshake. |
| Servidor → cliente | `error_sala`, `error_mensaje` | Informa rechazo de acceso o de mensaje. |
| Servidor → cliente | `nuevo_mensaje` | Difunde el mensaje persistido a participantes conectados a la sala. |
| Servidor → cliente | `notificacion_correo` | Informa al usuario destinatario conectado si se envió un correo; no difunde su contenido ni su dirección. |
| Servidor → cliente | `nuevo_articulo_barrio` | Notifica publicaciones a quienes se unieron a la sala del barrio. |
| Servidor → cliente | `estado_intercambio_actualizado` | Informa cambios de estado en la sala del intercambio. |
| Servidor → cliente | `nueva_jornada_acopio`, `acopio_actualizado` | Difunde creación de puntos y cambios de acumulado a sockets autenticados. |

No envíes JWT en la URL: usa el formulario de la consola, `handshake.auth.token`
o el encabezado Bearer en clientes propios. El catálogo completo de payloads se
consulta en `GET /sistema/catalogo-tiempo-real`.

La consola WebSocket muestra el historial de mensajes persistidos y los mensajes
nuevos recibidos mientras los participantes estén conectados a la sala del
intercambio. El sistema de correo no es un chat: solo emite un resultado de
entrega al destinatario conectado. Actualmente no hay una función independiente
de comentarios.

## Motivos de diseño

- **JWT y roles:** diferencian acciones públicas, de usuario, administrativas y
  de gestión de acopio sin permitir elevación de rol desde el registro.
- **Migraciones en lugar de sincronización automática:** hacen explícitos y
  revisables los cambios del esquema entre despliegues.
- **Transacciones en intercambios y aportes:** mantienen consistentes el estado
  de artículos, solicitudes, cantidades y capacidad ante operaciones
  concurrentes.
- **Límites de capacidad y datos históricos nulos:** no inventan cantidades ni
  registran aportes cuando no se puede comprobar la capacidad disponible.
- **Socket.IO con salas:** limita chat y notificaciones de barrio a los
  participantes/suscriptores pertinentes, y permite avisos de acopio en tiempo
  real.
- **CORS REST por lista explícita:** limita qué frontends pueden llamar a la API
  con credenciales; Socket.IO conserva su configuración independiente indicada
  en la sección de despliegue.

## Pruebas y documentación

```sh
npm run build
npm test -- --runInBand
```

La guía con secuencias manuales completas, payloads y escenarios de dos usuarios
está en [docs/guia-pruebas-manuales.md](./docs/guia-pruebas-manuales.md).
Swagger se publica en `/documentacion`. Para CORS REST en una instancia local:

```sh
npm run probar:cors -- --endpoint http://localhost:3000/api/v1/sistema/salud --permitido http://localhost:5173 --rechazado http://localhost:5174
```

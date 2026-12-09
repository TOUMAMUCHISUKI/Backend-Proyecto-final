# Guía de pruebas manuales: Swagger, roles, acopios y WebSocket

Usa una base de datos local de desarrollo o pruebas. No ejecutes estas
operaciones de escritura contra producción: crean usuarios, artículos,
intercambios, puntos y aportes.

## 1. Preparar el entorno

1. Copia `.env.example` a `.env` y configura MySQL, `JWT_SECRETO`,
   `CORS_ORIGENES`, `ADMIN_CORREO` y `ADMIN_CONTRASENA`.
2. Crea la base de datos indicada en `BD_NOMBRE`.
3. Ejecuta las migraciones y la semilla:

   ```sh
   npm run migracion:ejecutar
   npm run semilla:ejecutar
   ```

   Para crear el administrador inicial, activa `SEMILLA_ADMIN_ACTIVA=true` en
   `.env` solo durante la semilla. Usa una contraseña segura y vuelve a
   desactivar la opción después.
4. Inicia la API con `npm run start:dev`.
5. Abre `http://localhost:3000/documentacion`. También puedes copiar las URL
   impresas al iniciar el servidor; el namespace WebSocket es
   `http://localhost:3000/tiempo-real`.

En Swagger, pulsa **Authorize** y pega el `tokenAcceso` recibido al registrarte
o iniciar sesión. Repite **Authorize** cada vez que cambies de usuario. Para
obtener el token de otra cuenta, usa una ventana privada o cierra la autorización
actual antes de autorizar la nueva.

## 2. Comprobar el servidor y la base de datos

1. En **Sistema**, ejecuta `GET /api/v1/sistema/salud`.
2. Comprueba que la respuesta indique `estadoBaseDatos: "conectada"`.
3. Ejecuta `GET /api/v1/sistema/estadisticas-mocoa` para consultar el resumen y
   el ranking por barrio.
4. Ejecuta `GET /api/v1/sistema/catalogo-tiempo-real` para revisar namespace,
   autenticación, salas, eventos y ruta de la consola WebSocket.

Si la salud muestra la base de datos desconectada, resuelve primero la conexión
o las migraciones; las pruebas siguientes necesitan persistencia.

## 3. Crear dos vecinos y completar sus perfiles

En **Autenticación**:

1. Ejecuta `POST /api/v1/autenticacion/registro` dos veces, con correos
   distintos. Usa, por ejemplo:

   ```json
   {
     "correo": "vecino-a@example.test",
     "contrasena": "PruebaSegura123!",
     "nombreCompleto": "Vecino A",
     "barrio": "Olímpico",
     "telefono": "3001234567"
   }
   ```

   `telefono` debe contener exactamente 10 dígitos, sin espacios ni prefijo
   `+57`.

2. Guarda el `id` y `tokenAcceso` de cada respuesta. El registro asigna siempre
   el rol `usuario`; no envíes un rol en este cuerpo.
3. Autoriza Swagger con el token del vecino A. En **Usuarios**, ejecuta
   `GET /api/v1/usuarios/mi-perfil` y luego
   `PATCH /api/v1/usuarios/mi-perfil`:

   ```json
   {
     "nombreCompleto": "Vecino A",
     "barrio": "Olímpico",
     "telefono": "3001234567",
     "biografia": "Cuenta local para probar EcoTrueque."
   }
   ```

4. Comprueba el cambio con otro `GET /api/v1/usuarios/mi-perfil`.
5. Para practicar el login, ejecuta `POST /api/v1/autenticacion/iniciar-sesion`
   y autoriza Swagger con el nuevo `tokenAcceso`. También puedes probar
   `GET /api/v1/autenticacion/perfil-actual` para verificar la identidad del
   token autorizado.

## 4. Asignar y verificar el rol `gestor_acopio`

El rol se cambia desde una cuenta administradora; no existe autoasignación ni
solicitud de ascenso:

1. Inicia sesión en **Autenticación** con `ADMIN_CORREO` y
   `ADMIN_CONTRASENA` configurados para la semilla.
2. Pulsa **Authorize** y pega el token del administrador.
3. En **Usuarios**, ejecuta `PATCH /api/v1/usuarios/{id}/rol`, poniendo el ID
   del vecino A obtenido al registrarlo.
4. Envía:

   ```json
   {
     "rol": "gestor_acopio"
   }
   ```

5. Espera una respuesta `200`. Inicia sesión de nuevo como vecino A y reemplaza
   en **Authorize** el token viejo por el nuevo: el rol va dentro del JWT al
   emitirse.
6. Un usuario normal que intente crear un punto debe recibir `403`. El vecino A
   ya autorizado como gestor debe poder crear uno.

El administrador también puede asignar `usuario` o `administrador`. Cambiar un
rol en la base no modifica tokens ya emitidos; estos conservan sus permisos
hasta expirar.

## 5. Probar catálogo y ciclo de artículos

1. En **Artículos**, ejecuta `GET /api/v1/articulos/etiquetas/catalogo`.
   Reutiliza un `slug` devuelto, por ejemplo `alimentos`.
2. Opcionalmente, con token de administrador, prueba
   `POST /api/v1/articulos/etiquetas` con:

   ```json
   {
     "nombre": "Pruebas locales",
     "slug": "pruebas-locales"
   }
   ```

3. Autoriza con el vecino A. Ejecuta `POST /api/v1/articulos`:

   ```json
   {
     "titulo": "Canasta de prueba A",
     "descripcion": "Artículo temporal para validar el flujo de intercambio.",
     "tipo": "intercambio",
     "barrio": "Olímpico",
     "etiquetasSlugs": ["alimentos"]
   }
   ```

4. Guarda el ID devuelto. Consulta `GET /api/v1/articulos` (puedes filtrar con
   `busqueda`, `barrio`, `tipo` o `etiqueta`) y abre
   `GET /api/v1/articulos/{id}`.
5. Prueba `PATCH /api/v1/articulos/{id}` con el token del propietario y un campo
   parcial, por ejemplo `{"titulo":"Canasta de prueba A actualizada"}`.
   Solo el propietario o un administrador puede modificarlo mientras esté
   disponible.
6. Deja un artículo sin borrar para el flujo de intercambio. Para probar
   `DELETE /api/v1/articulos/{id}`, usa otro artículo disponible de prueba y su
   propietario; la operación hace borrado lógico y responde `204`.

Tipos aceptados: `intercambio`, `donacion` y `acopio`. Las etiquetas deben usar
slugs que existan en el catálogo.

## 6. Probar el ciclo de intercambio

Usa el artículo del vecino A y autoriza Swagger con el vecino B:

1. En **Intercambios**, ejecuta `POST /api/v1/intercambios`:

   ```json
   {
     "articuloId": 1,
     "mensajeInicial": "Hola, quisiera coordinar este intercambio."
   }
   ```

   Sustituye `1` por el ID real del artículo de A. El artículo debe pertenecer a
   otra cuenta y estar disponible. Guarda el ID del intercambio.
2. Ejecuta `GET /api/v1/intercambios/mios` como B y luego como A. Se puede
   filtrar por estado y por tipo `ENVIADAS`, `RECIBIDAS` o `TODAS`.
3. Cambia **Authorize** al token del vecino A, propietario del artículo.
   Ejecuta `PATCH /api/v1/intercambios/{id}/aceptar`. Solo el propietario puede
   aceptar una solicitud pendiente; el artículo queda reservado.
4. Antes de completar, puedes probar los mensajes WebSocket siguiendo el paso 8.
5. Ejecuta `GET /api/v1/intercambios/{id}/mensajes` como cualquiera de los dos
   participantes.
6. Como propietario A, ejecuta `PATCH /api/v1/intercambios/{id}/completar`.
   El estado pasa a completado y el artículo a intercambiado.

Para probar la ruta alternativa de cancelación, crea otro artículo y una
solicitud pendiente. Cualquiera de los participantes puede ejecutar
`PATCH /api/v1/intercambios/{id}/cancelar`; un intercambio completado no se
puede cancelar. Si ya estaba aceptado, el artículo vuelve a disponible. No
intentes completar después de cancelar.

## 7. Probar el rol gestor y los aportes de acopio

Autoriza Swagger con el token recién emitido del vecino A (`gestor_acopio`):

1. En **Acopios**, ejecuta `GET /api/v1/acopios/puntos` para ver puntos
   existentes. Puedes filtrar por `barrio`, `activo`, `pagina` y `limite`.
2. Ejecuta `POST /api/v1/acopios/puntos`:

   ```json
   {
     "nombre": "Punto de prueba Olímpico",
     "descripcion": "Recibimos plástico limpio y cartón.",
     "barrio": "Olímpico",
     "direccionReferencia": "Parque del barrio, costado norte",
     "tipoMaterial": "Plástico",
     "capacidadMaximaKg": 50
   }
   ```

   Guarda el ID. Al crearlo, el usuario autenticado queda asignado como gestor;
   no hay un campo para escoger a otro usuario.
3. Prueba `PATCH /api/v1/acopios/puntos/{id}` como A con un cambio parcial,
   por ejemplo `{"descripcion":"Recibimos plástico y cartón limpios."}`. La
   descripción es opcional y puede enviarse como texto o `null`. Un administrador
   puede editar cualquier punto; un gestor solo el suyo.
4. Cambia **Authorize** al vecino B (rol `usuario`) y ejecuta
   `POST /api/v1/acopios/puntos/{id}/aportes`:

   ```json
   {
     "cantidadKg": 0.5,
     "descripcion": "Aporte de prueba local"
   }
   ```

   Debe estar activo y tener capacidad disponible. El aporte mínimo es `0.10`
   kg. Una respuesta con `comprobanteEnviado: false` significa que el aporte sí
   se registró, pero falló el correo: **no repitas el POST**.
5. Consulta de nuevo `GET /api/v1/acopios/puntos` y comprueba el acumulado y el
   porcentaje. Opcionalmente, con A, ejecuta el PATCH con `{"activo":false}` y
   verifica que un nuevo aporte sea rechazado porque la jornada está cerrada.

Los puntos históricos con capacidad o acumulado `null` requieren revisión de
datos antes de aceptar aportes. No asignes cantidades estimadas para hacer pasar
la prueba.

## 8. Probar WebSocket con la consola

Abre `http://localhost:3000/consola-ws.html` en dos pestañas para observar a los
dos participantes. Cada pestaña mantiene su propio token en memoria.

1. En la primera pestaña, en **Iniciar sesión en esta API**, inicia sesión como
   A y pulsa **Conectar**. En la segunda, inicia sesión como B y pulsa
   **Conectar**. Debe aparecer `conexion_lista`.
2. Para probar el rechazo, pulsa **Desconectar** y luego **Probar sin token**.
   Debe aparecer `error_autenticacion`. Después vuelve a conectar con un JWT
   válido.
3. En ambas pestañas, escribe `Olímpico` en **Barrio** y pulsa **Unirse**.
   El servidor normaliza el nombre a `barrio:olimpico`.
4. Crea otro artículo REST en Swagger con barrio `Olímpico`. Las dos pestañas
   suscritas deben recibir `nuevo_articulo_barrio`.
5. Antes de completar el intercambio, escribe su ID en ambas pestañas y pulsa
   **Unirse** en **Salas**. Solo los participantes pueden unirse a
   `intercambio:{id}`.
6. Escribe un mensaje y pulsa **Enviar**. Ambas pestañas deben recibir
   `nuevo_mensaje`. El contenido debe tener entre 1 y 500 caracteres.
7. Con las dos pestañas todavía unidas a la sala, acepta o completa el
   intercambio desde Swagger. Deben recibir `estado_intercambio_actualizado`.
8. Mantén conectada al menos una pestaña autenticada y crea un punto de acopio
   desde Swagger: debe llegar `nueva_jornada_acopio`. Registra un aporte: debe
   llegar `acopio_actualizado`.
9. Pulsa **Desconectar** al terminar.

Los eventos de barrio e intercambio requieren unirse a sus salas; los eventos
de acopio se difunden a todas las conexiones autenticadas. El catálogo completo
está en `GET /api/v1/sistema/catalogo-tiempo-real`. La autenticación del
handshake requiere JWT; no uses el token como parámetro de URL.

## 9. Probar CORS REST

Con la API local iniciada, ejecuta un preflight desde un origen incluido en
`CORS_ORIGENES` y otro que no esté incluido:

```sh
npm run probar:cors -- --endpoint http://localhost:3000/api/v1/sistema/salud --permitido http://localhost:5173 --rechazado http://localhost:5174
```

El resultado esperado son dos líneas `PASS`: origen configurado aceptado y
origen ajeno sin `Access-Control-Allow-Origin`. Cambia los valores para que
coincidan con tu `.env`. Esta prueba valida CORS HTTP REST, no la política CORS
independiente de Socket.IO ni el comportamiento final de un navegador.

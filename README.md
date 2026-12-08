# EcoTrueque Mocoa API

API REST y WebSockets para la Red Comunitaria de Trueque, Donación y Acopio Barrial.

## Preparación local

1. Instala dependencias con `npm install`.
2. Configura `.env.development` con los datos locales de MySQL, un `JWT_SECRETO`
   de al menos 32 caracteres y los orígenes permitidos en `CORS_ORIGENES`.
3. Crea la base de datos configurada en `BD_NOMBRE` con charset `utf8mb4`.
4. Aplica la migración inicial y carga las etiquetas:

   ```sh
   npm run migracion:ejecutar
   npm run semilla:ejecutar
   ```

   La semilla de administrador viene desactivada. Para crearla, configura
   `SEMILLA_ADMIN_ACTIVA=true` y una contraseña de al menos 14 caracteres que
   incluya mayúsculas, minúsculas, números y símbolos. La semilla no reemplaza
   contraseñas ni modifica un administrador que ya exista.
5. Inicia el servidor con `npm run start:dev`.

La documentación Swagger queda disponible en `/documentacion`. Las respuestas
de recursos incluyen enlaces HATEOAS en `_links`; las colecciones se presentan
como `{ "elementos": [], "_links": {} }`.

## Modelo inicial

Las ocho entidades son Usuario, PerfilUsuario, Articulo, Etiqueta, Intercambio,
Acopio, Donacion y Notificacion. El perfil tiene relación 1:1 con el usuario;
usuarios poseen artículos, intercambios y notificaciones (1:N); artículos se
relacionan con etiquetas y con intercambios (N:M); acopios reciben donaciones
(1:N). El esquema se gestiona mediante migraciones; `BD_SINCRONIZAR` nunca se
habilita en producción.

## Validación

```sh
npm run build
npm test -- --runInBand
```

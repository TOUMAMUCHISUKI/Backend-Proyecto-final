import * as Joi from 'joi';

export const esquemaConfiguracion = Joi.object({
  NODE_ENV: Joi.string()
    .valid('development', 'production', 'test')
    .default('development'),
  PUERTO: Joi.number().port().default(3000),
  PREFIJO_API: Joi.string().default('api/v1'),
  URL_BASE: Joi.string().uri().required(),
  CORS_ORIGENES: Joi.string()
    .custom((valor: string, helpers) => {
      const origenes = valor.split(',').map((origen) => origen.trim());
      const origenesInvalidos = origenes.some((origen) => {
        if (!origen || origen === '*') {
          return true;
        }

        try {
          const url = new URL(origen);
          return (
            !['http:', 'https:'].includes(url.protocol) || url.origin !== origen
          );
        } catch {
          return true;
        }
      });

      return origenesInvalidos ? helpers.error('string.uri') : valor;
    })
    .required(),
  BD_HOST: Joi.string().required(),
  BD_PUERTO: Joi.number().port().default(3306),
  BD_USUARIO: Joi.string().required(),
  BD_CONTRASENA: Joi.string().allow('').default(''),
  BD_NOMBRE: Joi.string().required(),
  BD_TLS_CA: Joi.string().when('NODE_ENV', {
    is: 'test',
    then: Joi.string().min(1),
    otherwise: Joi.forbidden(),
  }),
  BD_POOL_LIMITE: Joi.number().integer().min(1).default(10),
  BD_SINCRONIZAR: Joi.boolean().default(false),
  BD_LOGS: Joi.boolean().default(false),
  JWT_SECRETO: Joi.string().min(32).required(),
  JWT_EXPIRACION: Joi.string().default('8h'),
  BCRYPT_RONDAS: Joi.number().integer().min(4).max(15).default(10),
  THROTTLE_TTL_MS: Joi.number().integer().min(1).default(60000),
  THROTTLE_LIMITE: Joi.number().integer().min(1).default(60),
  THROTTLE_AUTH_LIMITE: Joi.number().integer().min(1).default(10),
  SEMILLA_ADMIN_ACTIVA: Joi.boolean().default(false),
  ADMIN_CORREO: Joi.string().email().required(),
  ADMIN_CONTRASENA: Joi.string().when('SEMILLA_ADMIN_ACTIVA', {
    is: true,
    then: Joi.string().min(6).required(),
    otherwise: Joi.string().allow('').default(''),
  }),
  ADMIN_NOMBRE: Joi.string().required(),
  ADMIN_BARRIO: Joi.string().required(),
  ADMIN_TELEFONO: Joi.string()
    .pattern(/^[0-9]{10}$/)
    .allow('')
    .default(''),
  CORREO_ACTIVO: Joi.boolean().default(false),
  CORREO_HOST: Joi.string().required(),
  CORREO_PUERTO: Joi.number().port().default(2525),
  CORREO_SEGURO: Joi.boolean().default(false),
  CORREO_USUARIO: Joi.string().allow('').default(''),
  CORREO_CONTRASENA: Joi.string().allow('').default(''),
  CORREO_REMITENTE: Joi.string().required(),
  WS_PRUEBA_ARRANQUE: Joi.boolean().default(false),
  WS_TEST_WRITE_ENABLED: Joi.boolean().default(false),
});

export function validarConfiguracion(
  entorno: NodeJS.ProcessEnv = process.env,
): void {
  const { error } = esquemaConfiguracion.validate(entorno, {
    abortEarly: false,
    allowUnknown: true,
  });

  if (error) {
    throw error;
  }
}

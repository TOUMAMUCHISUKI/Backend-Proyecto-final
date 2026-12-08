import { ConfigService } from '@nestjs/config';
import { TypeOrmModuleOptions } from '@nestjs/typeorm';

function leerBooleano(valor: boolean | string | undefined): boolean {
  return valor === true || valor === 'true';
}

export function crearConfiguracionBd(
  configuracion: ConfigService,
): TypeOrmModuleOptions {
  const entorno = configuracion.get<string>('NODE_ENV');
  const sincronizar =
    leerBooleano(configuracion.get<boolean | string>('BD_SINCRONIZAR')) &&
    entorno !== 'production';

  return {
    type: 'mysql',
    host: configuracion.getOrThrow<string>('BD_HOST'),
    port: Number(configuracion.getOrThrow<string>('BD_PUERTO')),
    username: configuracion.getOrThrow<string>('BD_USUARIO'),
    password: configuracion.getOrThrow<string>('BD_CONTRASENA'),
    database: configuracion.getOrThrow<string>('BD_NOMBRE'),
    autoLoadEntities: true,
    synchronize: sincronizar,
    logging: leerBooleano(configuracion.get<boolean | string>('BD_LOGS')),
    extra: {
      connectionLimit: Number(
        configuracion.getOrThrow<string>('BD_POOL_LIMITE'),
      ),
    },
  };
}

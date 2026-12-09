import { readFileSync } from 'node:fs';
import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Module } from '@nestjs/common';
import { esquemaConfiguracion } from './configuracion/esquema-configuracion';
import { InterceptorHateoas } from './comun/interceptores/interceptor-hateoas.interceptor';
import { Usuario } from './modulos/usuarios/entidades/usuario.entity';
import { PerfilUsuario } from './modulos/usuarios/entidades/perfil-usuario.entity';
import { Articulo } from './modulos/articulos/entidades/articulo.entity';
import { Etiqueta } from './modulos/articulos/entidades/etiqueta.entity';
import { Intercambio } from './modulos/intercambios/entidades/intercambio.entity';
import { Acopio } from './modulos/acopios/entidades/acopio.entity';
import { Donacion } from './modulos/acopios/entidades/donacion.entity';
import { Notificacion } from './modulos/notificaciones/entidades/notificacion.entity';
import { MensajeChat } from './modulos/intercambios/entidades/mensaje-chat.entity';
import { AutenticacionModule } from './modulos/autenticacion/autenticacion.module';
import { UsuariosModule } from './modulos/usuarios/usuarios.module';
import { NotificacionesModule } from './modulos/notificaciones/notificaciones.module';
import { ArticulosModule } from './modulos/articulos/articulos.module';
import { IntercambiosModule } from './modulos/intercambios/intercambios.module';
import { AcopiosModule } from './modulos/acopios/acopios.module';
import { SistemaModule } from './modulos/sistema/sistema.module';
import { TiempoRealModule } from './modulos/tiempo-real/tiempo-real.module';

function leerNumero(
  configuracion: ConfigService,
  clave: string,
  predeterminado: number,
): number {
  const valor = configuracion.get<string | number>(clave);
  const numero = Number(valor ?? predeterminado);
  if (!Number.isFinite(numero)) {
    throw new Error(`La variable ${clave} debe ser numérica.`);
  }
  return numero;
}

function leerBooleano(configuracion: ConfigService, clave: string): boolean {
  const valor = configuracion.get<string | boolean>(clave);
  return valor === true || valor === 'true';
}

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath:
        process.env.NODE_ENV === 'test'
          ? (process.env.TEST_ENV_FILE ?? '.env.test')
          : '.env',
      validationSchema: esquemaConfiguracion,
      validationOptions: {
        abortEarly: false,
        allowUnknown: true,
      },
    }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (configuracion: ConfigService) => {
        const host = configuracion.getOrThrow<string>('BD_HOST');
        const entorno = configuracion.get<string>('NODE_ENV');
        const sincronizar = leerBooleano(configuracion, 'BD_SINCRONIZAR');
        if (entorno === 'test' && sincronizar) {
          throw new Error(
            'BD_SINCRONIZAR debe permanecer desactivado en el entorno de pruebas.',
          );
        }
        const caTls =
          entorno === 'test'
            ? configuracion.get<string>('BD_TLS_CA')
            : undefined;

        if (caTls && host !== 'localhost') {
          throw new Error(
            'BD_HOST debe ser localhost al validar la identidad TLS de pruebas.',
          );
        }

        return {
          type: 'mysql' as const,
          host,
          port: leerNumero(configuracion, 'BD_PUERTO', 3306),
          username: configuracion.getOrThrow<string>('BD_USUARIO'),
          password: configuracion.getOrThrow<string>('BD_CONTRASENA'),
          database: configuracion.getOrThrow<string>('BD_NOMBRE'),
          entities: [
            Usuario,
            PerfilUsuario,
            Articulo,
            Etiqueta,
            Intercambio,
            Acopio,
            Donacion,
            Notificacion,
            MensajeChat,
          ],
          migrationsTableName: 'migraciones_typeorm',
          migrationsRun: false,
          dropSchema: false,
          synchronize: entorno === 'test'
            ? false
            : sincronizar && entorno !== 'production',
          logging: leerBooleano(configuracion, 'BD_LOGS'),
          ssl: caTls
            ? {
                ca: readFileSync(caTls),
                rejectUnauthorized: true,
                verifyIdentity: true,
              }
            : undefined,
          extra: {
            connectionLimit: leerNumero(configuracion, 'BD_POOL_LIMITE', 10),
          },
        };
      },
    }),
    ThrottlerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (configuracion: ConfigService) => [
        {
          ttl: leerNumero(configuracion, 'THROTTLE_TTL_MS', 60000),
          limit: leerNumero(configuracion, 'THROTTLE_LIMITE', 60),
        },
      ],
    }),
    UsuariosModule,
    NotificacionesModule,
    AutenticacionModule,
    ArticulosModule,
    IntercambiosModule,
    AcopiosModule,
    SistemaModule,
    TiempoRealModule,
  ],
  providers: [
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
    {
      provide: APP_INTERCEPTOR,
      useClass: InterceptorHateoas,
    },
  ],
})
export class AppModule {}

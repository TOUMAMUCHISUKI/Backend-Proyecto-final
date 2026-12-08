import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Module } from '@nestjs/common';
import { esquemaConfiguracion } from './configuracion/esquema-configuracion';
import { GuardiaRoles } from './comun/guardias/guardia-roles.guard';
import { InterceptorHateoas } from './comun/interceptores/interceptor-hateoas.interceptor';
import { Usuario } from './modulos/usuarios/entidades/usuario.entity';
import { PerfilUsuario } from './modulos/usuarios/entidades/perfil-usuario.entity';
import { Articulo } from './modulos/articulos/entidades/articulo.entity';
import { Etiqueta } from './modulos/articulos/entidades/etiqueta.entity';
import { Intercambio } from './modulos/intercambios/entidades/intercambio.entity';
import { Acopio } from './modulos/acopios/entidades/acopio.entity';
import { Donacion } from './modulos/acopios/entidades/donacion.entity';
import { Notificacion } from './modulos/notificaciones/entidades/notificacion.entity';
import { AutenticacionModule } from './modulos/autenticacion/autenticacion.module';
import { UsuariosModule } from './modulos/usuarios/usuarios.module';
import { NotificacionesModule } from './modulos/notificaciones/notificaciones.module';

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
      envFilePath: [
        `.env.${process.env.NODE_ENV || 'development'}`,
        '.env',
      ],
      validationSchema: esquemaConfiguracion,
      validationOptions: {
        abortEarly: false,
        allowUnknown: true,
      },
    }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (configuracion: ConfigService) => ({
        type: 'mysql' as const,
        host: configuracion.getOrThrow<string>('BD_HOST'),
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
        ],
        migrationsTableName: 'migraciones_typeorm',
        synchronize:
          leerBooleano(configuracion, 'BD_SINCRONIZAR') &&
          configuracion.get<string>('NODE_ENV') !== 'production',
        logging: leerBooleano(configuracion, 'BD_LOGS'),
        extra: {
          connectionLimit: leerNumero(configuracion, 'BD_POOL_LIMITE', 10),
        },
      }),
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
  ],
  providers: [
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
    {
      provide: APP_GUARD,
      useClass: GuardiaRoles,
    },
    {
      provide: APP_INTERCEPTOR,
      useClass: InterceptorHateoas,
    },
  ],
})
export class AppModule {}

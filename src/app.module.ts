import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { ServeStaticModule } from '@nestjs/serve-static';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { TypeOrmModule } from '@nestjs/typeorm';
import { join } from 'node:path';
import { obtenerArchivosEntorno } from './configuracion/archivos-entorno';
import { crearConfiguracionBd } from './configuracion/configuracion-bd';
import { esquemaEntorno } from './configuracion/esquema-entorno';
import { MiddlewareRegistroPeticiones } from './comun/middlewares/registro-peticiones.middleware';
import { BaseDatosModule } from './base-datos/base-datos.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: obtenerArchivosEntorno(),
      validationSchema: esquemaEntorno,
      validationOptions: {
        abortEarly: false,
        allowUnknown: true,
      },
    }),
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: crearConfiguracionBd,
    }),
    BaseDatosModule,
    ThrottlerModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configuracion: ConfigService) => [
        {
          ttl: Number(configuracion.getOrThrow<string>('THROTTLE_TTL_MS')),
          limit: Number(configuracion.getOrThrow<string>('THROTTLE_LIMITE')),
        },
      ],
    }),
    ServeStaticModule.forRoot({
      rootPath: join(process.cwd(), 'publico'),
      exclude: ['/api/(.*)', '/documentacion(.*)'],
    }),
  ],
  providers: [
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(MiddlewareRegistroPeticiones).forRoutes('*');
  }
}

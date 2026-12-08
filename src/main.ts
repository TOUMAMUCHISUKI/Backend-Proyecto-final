import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { NextFunction, Request, Response } from 'express';
import helmet from 'helmet';
import * as os from 'node:os';
import { AppModule } from './app.module';
import { FiltroExcepcionesGlobales } from './comun/filtros/filtro-excepciones-globales.filter';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);
  const configuracion = app.get(ConfigService);
  const puerto = Number(configuracion.getOrThrow<string>('PUERTO'));
  if (!Number.isInteger(puerto) || puerto < 1 || puerto > 65535) {
    throw new Error('PUERTO debe ser un puerto válido.');
  }
  const prefijoApi = configuracion.getOrThrow<string>('PREFIJO_API');
  const origenesCors = configuracion
    .getOrThrow<string>('CORS_ORIGENES')
    .split(',')
    .map((origen) => origen.trim())
    .filter(Boolean);

  app.use(helmet());
  // Swagger UI requiere scripts inline; la CSP sigue activa en las rutas de la API.
  app.use(
    '/documentacion',
    (_solicitud: Request, respuesta: Response, siguiente: NextFunction) => {
      respuesta.removeHeader('Content-Security-Policy');
      siguiente();
    },
  );
  app.enableCors({
    origin: origenesCors,
    credentials: true,
  });
  app.setGlobalPrefix(prefijoApi);
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: true,
    }),
  );
  app.useGlobalFilters(new FiltroExcepcionesGlobales());

  const documento = new DocumentBuilder()
    .setTitle('EcoTrueque Mocoa')
    .setDescription(
      'API REST y WebSockets de la Red Comunitaria de Trueque, Donación y Acopio Barrial.',
    )
    .setVersion('1.0.0')
    .addBearerAuth()
    .build();

  SwaggerModule.setup(
    'documentacion',
    app,
    SwaggerModule.createDocument(app, documento),
    {
      swaggerOptions: {
        tagsSorter: 'alpha',
        operationsSorter: 'method',
        docExpansion: 'none',
        displayRequestDuration: true,
        persistAuthorization: true,
      },
      customSiteTitle: 'EcoTrueque Mocoa - Documentación API',
    },
  );

  await app.listen(puerto);

  console.info(`
============================================================
 EcoTrueque Mocoa API
 Entorno: ${configuracion.getOrThrow<string>('NODE_ENV')}
 URL: ${await app.getUrl()}
 Documentacion: ${await app.getUrl()}/documentacion
 Sistema: ${os.type()} ${os.release()} ${os.arch()}
============================================================
`);
}

void bootstrap();

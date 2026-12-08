import { ValidationPipe, Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { NextFunction, Request, Response } from 'express';
import helmet from 'helmet';
import * as os from 'node:os';
import { AppModule } from './app.module';
import { FiltroExcepcionesHttp } from './comun/filtros/filtro-excepciones-http.filter';
import { InterceptorRespuesta } from './comun/interceptores/interceptor-respuesta.interceptor';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);
  const configuracion = app.get(ConfigService);
  const puerto = Number(configuracion.getOrThrow<string>('PUERTO'));
  if (!Number.isInteger(puerto) || puerto < 1 || puerto > 65535) {
    throw new Error('PUERTO debe ser un puerto válido.');
  }

  const prefijoApi = configuracion
    .getOrThrow<string>('PREFIJO_API')
    .replace(/^\/+|\/+$/g, '');
  const urlBase = configuracion
    .getOrThrow<string>('URL_BASE')
    .replace(/\/+$/g, '');
  const origenesCors = configuracion
    .getOrThrow<string>('CORS_ORIGENES')
    .split(',')
    .map((origen) => origen.trim())
    .filter(Boolean);

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );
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
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: true },
    }),
  );
  app.useGlobalFilters(new FiltroExcepcionesHttp());
  app.useGlobalInterceptors(new InterceptorRespuesta());

  const descripcion = [
    'API REST de EcoTrueque Mocoa.',
    '',
    '| Transporte | Namespace / ruta |',
    '| --- | --- |',
    '| WebSocket | `/tiempo-real` |',
    '| Consola WebSocket | [`/consola-ws.html`](/consola-ws.html) |',
  ].join('\n');
  const documento = new DocumentBuilder()
    .setTitle('API EcoTrueque Mocoa')
    .setDescription(descripcion)
    .setVersion('1.0')
    .addBearerAuth()
    .build();

  SwaggerModule.setup(
    'documentacion',
    app,
    SwaggerModule.createDocument(app, documento),
  );

  await app.listen(puerto);

  const memoriaTotalGb = (os.totalmem() / 1024 ** 3).toFixed(2);
  const memoriaLibreGb = (os.freemem() / 1024 ** 3).toFixed(2);
  const urlApi = `${urlBase}/${prefijoApi}`;
  const logger = new Logger('Arranque');

  logger.log(
    [
      '============================================================',
      'EcoTrueque Mocoa API',
      `Equipo: ${os.hostname()}`,
      `Memoria RAM libre/total: ${memoriaLibreGb}/${memoriaTotalGb} GB`,
      `Node.js: ${process.version}`,
      `REST: ${urlApi}`,
      `Swagger: ${urlBase}/documentacion`,
      `WebSocket: ${urlBase}/tiempo-real`,
      `Consola WebSocket: ${urlBase}/consola-ws.html`,
      '============================================================',
    ].join('\n'),
  );
}

void bootstrap();

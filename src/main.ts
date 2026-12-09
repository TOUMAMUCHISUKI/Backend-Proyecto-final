import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { NextFunction, Request, Response } from 'express';
import helmet from 'helmet';
import * as os from 'node:os';
import { resolve } from 'node:path';
import { FiltroExcepcionesGlobales } from './comun/filtros/filtro-excepciones-globales.filter';
import {
  cargarEntornoPrivadoPruebas,
  verificarBasePruebasAntesDeArranque,
} from './base-datos/arranque-pruebas.util';

async function bootstrap(): Promise<void> {
  if (process.env.NODE_ENV === 'test') {
    cargarEntornoPrivadoPruebas();
    await verificarBasePruebasAntesDeArranque(process.env, async () => {
      const { default: fuenteDatos } = await import('./base-datos/fuente-datos');
      return fuenteDatos;
    });
  }

  const { AppModule } = await import('./app.module');
  const app = await NestFactory.create(AppModule);
  const configuracion = app.get(ConfigService);
  const entorno = configuracion.getOrThrow<string>('NODE_ENV');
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
  app.use(
    '/consola-ws.html',
    (_solicitud: Request, respuesta: Response, siguiente: NextFunction) => {
      respuesta.removeHeader('Content-Security-Policy');
      siguiente();
    },
  );
  app.getHttpAdapter()
    .getInstance()
    .get(
      '/consola-ws.html',
      (_solicitud: Request, respuesta: Response, siguiente: NextFunction) => {
        respuesta.sendFile(
          resolve(process.cwd(), 'publico', 'consola-ws.html'),
          (error?: Error) => {
            if (error) siguiente(error);
          },
        );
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

  if (entorno === 'test') {
    await app.listen(puerto, '127.0.0.1');
  } else {
    await app.listen(puerto);
  }

  const urlBase = await app.getUrl();
  const prefijoNormalizado = prefijoApi.replace(/^\/+|\/+$/g, '');
  const urlSalud = new URL(
    `${prefijoNormalizado}/sistema/salud`,
    `${urlBase}/`,
  ).toString();

  console.info(`
============================================================
 EcoTrueque Mocoa | API iniciada
 Entorno:              ${entorno}
 API:                  ${urlBase}/${prefijoNormalizado}
 Swagger:              ${urlBase}/documentacion
 Consola WebSocket:    ${urlBase}/consola-ws.html
 Namespace Socket.IO:  ${urlBase}/tiempo-real
 CORS REST permitido:  ${origenesCors.join(', ')}
 Sistema:              ${os.type()} ${os.release()} ${os.arch()}

 Prueba CORS (preflight):
 npm run probar:cors -- --endpoint ${urlSalud} --permitido <origen-configurado> --rechazado <origen-no-configurado>
============================================================
`);
}

void bootstrap();

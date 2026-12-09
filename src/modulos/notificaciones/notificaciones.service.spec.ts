import { Logger } from '@nestjs/common';
jest.mock('nodemailer', () => ({
  createTransport: jest.fn(() => ({ sendMail: jest.fn().mockResolvedValue({}) })),
}));

import * as fs from 'node:fs';
import * as path from 'node:path';
import * as nodemailer from 'nodemailer';
import { ConfigService } from '@nestjs/config';
import { NotificacionesService } from './notificaciones.service';

describe('NotificacionesService', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('lee plantilla y reemplaza las variables del correo', async () => {
    const enviar = jest.fn().mockResolvedValue({});
    (nodemailer.createTransport as jest.Mock).mockReturnValue({ sendMail: enviar });
    const configuracion = {
      get: jest.fn((clave: string) =>
        ({
          CORREO_ACTIVO: 'true',
          CORREO_HOST: 'smtp.test',
          CORREO_PUERTO: '2525',
          CORREO_SEGURO: false,
          CORREO_REMITENTE: 'eco@test.co',
        })[clave],
      ),
    } as unknown as ConfigService;
    const servicio = new NotificacionesService(configuracion);

    await servicio.enviarBienvenida(
      'milton@mocoa.co',
      'Milton Hernandez',
      'Mocoa Centro',
    );

    const html = fs.readFileSync(
      path.resolve(process.cwd(), 'publico/correo/bienvenida.html'),
      'utf8',
    );
    expect(html).toContain('{{nombreCompleto}}');
    expect(enviar).toHaveBeenCalledWith(
      expect.objectContaining({
        html: expect.stringContaining('Milton Hernandez'),
      }),
    );
  });

  it('escapa valores dinámicos antes de insertarlos en el HTML', async () => {
    const enviar = jest.fn().mockResolvedValue({});
    (nodemailer.createTransport as jest.Mock).mockReturnValue({ sendMail: enviar });
    const configuracion = {
      get: jest.fn((clave: string) =>
        ({
          CORREO_ACTIVO: 'true',
          CORREO_HOST: 'smtp.test',
          CORREO_PUERTO: '2525',
          CORREO_SEGURO: false,
          CORREO_REMITENTE: 'eco@test.co',
        })[clave],
      ),
    } as unknown as ConfigService;
    const servicio = new NotificacionesService(configuracion);

    await servicio.enviarBienvenida(
      'milton@mocoa.co',
      '<script>alert("x")</script>',
      'Mocoa & Centro',
    );

    expect(enviar).toHaveBeenCalledWith(
      expect.objectContaining({
        html: expect.stringContaining(
          '&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;',
        ),
      }),
    );
    expect(enviar).toHaveBeenCalledWith(
      expect.objectContaining({
        html: expect.not.stringContaining('<script>'),
      }),
    );
  });

  it('renderiza las variables de las cuatro plantillas de notificación', async () => {
    const enviar = jest.fn().mockResolvedValue({});
    (nodemailer.createTransport as jest.Mock).mockReturnValue({ sendMail: enviar });
    const configuracion = {
      get: jest.fn((clave: string) =>
        ({
          CORREO_ACTIVO: 'true',
          CORREO_HOST: 'smtp.test',
          CORREO_PUERTO: '2525',
          CORREO_SEGURO: false,
          CORREO_REMITENTE: 'eco@test.co',
        })[clave],
      ),
    } as unknown as ConfigService;
    const servicio = new NotificacionesService(configuracion);

    await servicio.enviarBienvenida('vecino@test.co', 'Vecino Uno', 'Centro');
    await servicio.enviarNuevaSolicitud(
      'dueno@test.co',
      'Dueño Uno',
      'Solicitante Uno',
      'Bicicleta',
      'Me interesa el artículo.',
    );
    await servicio.enviarIntercambioAceptado(
      'vecino@test.co',
      'Vecino Uno',
      'Bicicleta',
      'Centro',
      42,
    );
    await servicio.enviarComprobanteAcopio(
      'vecino@test.co',
      'Vecino Uno',
      'Punto Centro',
      'Centro',
      2.5,
      'Botellas plásticas',
    );

    const htmls = enviar.mock.calls.map(([correo]) => correo.html as string);
    expect(htmls).toHaveLength(4);
    htmls.forEach((html) => expect(html).not.toMatch(/\{\{[^}]+\}\}/));
    expect(htmls[1]).toContain('Me interesa el artículo.');
    expect(htmls[2]).toContain('intercambio:42');
    expect(htmls[3]).toContain('2.5 kg');
  });

  it('informa si el comprobante se envió sin usar un SMTP real', async () => {
    const enviar = jest.fn().mockResolvedValue({});
    (nodemailer.createTransport as jest.Mock).mockReturnValue({
      sendMail: enviar,
    });
    const configuracion = {
      get: jest.fn((clave: string) =>
        ({
          CORREO_ACTIVO: true,
          CORREO_HOST: 'smtp.test',
          CORREO_PUERTO: '2525',
          CORREO_SEGURO: false,
          CORREO_REMITENTE: 'eco@test.co',
        })[clave],
      ),
    } as unknown as ConfigService;
    const servicio = new NotificacionesService(configuracion);

    await expect(
      servicio.enviarComprobanteAcopio(
        'vecino@test.co',
        'Vecino',
        'Punto Centro',
        'Centro',
        0.5,
        'Botellas',
      ),
    ).resolves.toBe(true);
    expect(enviar).toHaveBeenCalled();
  });

  it('devuelve false cuando el transporte simulado falla', async () => {
    const enviar = jest.fn().mockRejectedValue(new Error('SMTP no disponible'));
    (nodemailer.createTransport as jest.Mock).mockReturnValue({
      sendMail: enviar,
    });
    const configuracion = {
      get: jest.fn((clave: string) =>
        ({
          CORREO_ACTIVO: true,
          CORREO_HOST: 'smtp.test',
          CORREO_PUERTO: '2525',
          CORREO_SEGURO: false,
          CORREO_REMITENTE: 'eco@test.co',
        })[clave],
      ),
    } as unknown as ConfigService;
    const servicio = new NotificacionesService(configuracion);
    jest.spyOn(Logger.prototype, 'warn').mockImplementation();

    await expect(
      servicio.enviarComprobanteAcopio(
        'vecino@test.co',
        'Vecino',
        'Punto Centro',
        'Centro',
        0.5,
        'Botellas',
      ),
    ).resolves.toBe(false);
  });
});

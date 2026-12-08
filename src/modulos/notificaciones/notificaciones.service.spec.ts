jest.mock('nodemailer', () => ({
  createTransport: jest.fn(() => ({ sendMail: jest.fn().mockResolvedValue({}) })),
}));

import * as fs from 'node:fs';
import * as path from 'node:path';
import * as nodemailer from 'nodemailer';
import { ConfigService } from '@nestjs/config';
import { NotificacionesService } from './notificaciones.service';

describe('NotificacionesService', () => {
  it('lee plantilla, reemplaza variables y adjunta el CID', async () => {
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
        attachments: [
          expect.objectContaining({
            cid: 'ecotrueque-banner@mocoa',
            filename: 'ecotrueque-mocoa.gif',
          }),
        ],
      }),
    );
  });
});

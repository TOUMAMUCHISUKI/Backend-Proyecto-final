import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';

export function crearTransportadorCorreo(
  configuracion: ConfigService,
): nodemailer.Transporter {
  return nodemailer.createTransport({
    host: configuracion.get<string>('CORREO_HOST'),
    port: Number(configuracion.get<string>('CORREO_PUERTO') ?? 2525),
    secure: configuracion.get<boolean>('CORREO_SEGURO') === true,
    auth:
      configuracion.get<string>('CORREO_USUARIO')
        ? {
            user: configuracion.get<string>('CORREO_USUARIO'),
            pass: configuracion.get<string>('CORREO_CONTRASENA'),
          }
        : undefined,
  });
}

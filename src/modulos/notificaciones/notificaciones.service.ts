import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as fs from 'node:fs';
import * as path from 'node:path';
import * as nodemailer from 'nodemailer';
import { crearTransportadorCorreo } from './configuracion-correo';

function escaparHtml(valor: string): string {
  const entidades: Record<string, string> = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  };
  return valor.replace(/[&<>"']/g, (caracter) => entidades[caracter] ?? caracter);
}

@Injectable()
export class NotificacionesService {
  private readonly logger = new Logger('NotificacionesService');
  private readonly transportador: nodemailer.Transporter;

  constructor(private readonly configuracion: ConfigService) {
    this.transportador = crearTransportadorCorreo(configuracion);
  }

  private reemplazarVariables(
    plantilla: string,
    variables: Record<string, string | number | null | undefined>,
  ): string {
    return Object.entries(variables).reduce(
      (contenido, [clave, valor]) =>
        contenido.replaceAll(
          `{{${clave}}}`,
          escaparHtml(String(valor ?? '')),
        ),
      plantilla,
    );
  }

  private async enviar(
    destinatario: string,
    asunto: string,
    plantillaNombre: string,
    variables: Record<string, string | number | null | undefined>,
  ): Promise<boolean> {
    const directorio = path.resolve(process.cwd(), 'publico', 'correo');
    const contenido = fs.readFileSync(
      path.join(directorio, `${plantillaNombre}.html`),
      'utf8',
    );
    const html = this.reemplazarVariables(contenido, variables);
    const activo =
      this.configuracion.get<string | boolean>('CORREO_ACTIVO') === true ||
      this.configuracion.get<string | boolean>('CORREO_ACTIVO') === 'true';

    if (!activo) {
      this.logger.log(
        `Correo simulado para ${destinatario}: "${asunto}" (${plantillaNombre}.html)`,
      );
      return false;
    }

    try {
      await this.transportador.sendMail({
        from: this.configuracion.get<string>('CORREO_REMITENTE'),
        to: destinatario,
        subject: asunto,
        html,
      });
      return true;
    } catch (error) {
      this.logger.warn(
        `No fue posible enviar el correo "${asunto}" a ${destinatario}: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
      return false;
    }
  }

  async enviarBienvenida(
    destinatario: string,
    nombreCompleto: string,
    barrio: string,
  ): Promise<void> {
    await this.enviar(destinatario, 'Bienvenido a EcoTrueque Mocoa', 'bienvenida', {
      nombreCompleto,
      barrio,
    });
  }

  async enviarNuevaSolicitud(
    destinatario: string,
    nombreDueno: string,
    nombreSolicitante: string,
    tituloArticulo: string,
    mensajeInicial: string,
  ): Promise<boolean> {
    return this.enviar(destinatario, 'Nueva solicitud de intercambio', 'nueva-solicitud', {
      nombreDueno,
      nombreSolicitante,
      tituloArticulo,
      mensajeInicial,
    });
  }

  async enviarIntercambioAceptado(
    destinatario: string,
    nombreVecino: string,
    tituloArticulo: string,
    barrio: string,
    intercambioId: number,
  ): Promise<boolean> {
    return this.enviar(
      destinatario,
      'Tu intercambio fue aceptado',
      'intercambio-aceptado',
      { nombreVecino, tituloArticulo, barrio, intercambioId },
    );
  }

  async enviarComprobanteAcopio(
    destinatario: string,
    nombreVecino: string,
    nombrePunto: string,
    barrio: string,
    cantidadKg: number,
    descripcion: string,
  ): Promise<boolean> {
    return this.enviar(
      destinatario,
      'Comprobante de acopio',
      'comprobante-acopio',
      {
        nombreVecino,
        nombrePunto,
        barrio,
        cantidadKg,
        descripcion,
      },
    );
  }
}

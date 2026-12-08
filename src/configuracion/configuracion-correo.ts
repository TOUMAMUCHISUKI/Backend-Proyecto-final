import { ConfigService } from '@nestjs/config';

export interface ConfiguracionCorreo {
  activo: boolean;
  host: string;
  puerto: number;
  seguro: boolean;
  usuario: string;
  contrasena: string;
  remitente: string;
}

function leerBooleano(valor: boolean | string | undefined): boolean {
  return valor === true || valor === 'true';
}

export function crearConfiguracionCorreo(
  configuracion: ConfigService,
): ConfiguracionCorreo {
  return {
    activo: leerBooleano(configuracion.get<boolean | string>('CORREO_ACTIVO')),
    host: configuracion.getOrThrow<string>('CORREO_HOST'),
    puerto: Number(configuracion.getOrThrow<string>('CORREO_PUERTO')),
    seguro: leerBooleano(configuracion.get<boolean | string>('CORREO_SEGURO')),
    usuario: configuracion.get<string>('CORREO_USUARIO', ''),
    contrasena: configuracion.get<string>('CORREO_CONTRASENA', ''),
    remitente: configuracion.getOrThrow<string>('CORREO_REMITENTE'),
  };
}

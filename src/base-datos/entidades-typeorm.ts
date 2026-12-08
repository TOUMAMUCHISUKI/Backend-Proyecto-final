import { AporteAcopio } from '../modulos/acopios/entidades/aporte-acopio.entity';
import { PuntoAcopio } from '../modulos/acopios/entidades/punto-acopio.entity';
import { Articulo } from '../modulos/articulos/entidades/articulo.entity';
import { Etiqueta } from '../modulos/articulos/entidades/etiqueta.entity';
import { MensajeChat } from '../modulos/intercambios/entidades/mensaje-chat.entity';
import { SolicitudIntercambio } from '../modulos/intercambios/entidades/solicitud-intercambio.entity';
import { PerfilUsuario } from '../modulos/usuarios/entidades/perfil-usuario.entity';
import { Usuario } from '../modulos/usuarios/entidades/usuario.entity';

export const ENTIDADES_TYPEORM = [
  Usuario,
  PerfilUsuario,
  Etiqueta,
  Articulo,
  SolicitudIntercambio,
  MensajeChat,
  PuntoAcopio,
  AporteAcopio,
];

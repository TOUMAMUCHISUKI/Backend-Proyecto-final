import { ConflictException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { RolUsuario } from '../../comun/enumeraciones/rol-usuario.enum';
import { Usuario } from '../usuarios/entidades/usuario.entity';
import { UsuariosService } from '../usuarios/usuarios.service';
import { NotificacionesService } from '../notificaciones/notificaciones.service';
import { RegistroDto } from './dtos/registro.dto';

@Injectable()
export class AutenticacionService {
  constructor(
    private readonly usuariosService: UsuariosService,
    private readonly jwtService: JwtService,
    private readonly configuracion: ConfigService,
    private readonly notificacionesService: NotificacionesService,
  ) {}

  async registrar(dto: RegistroDto): Promise<{ usuario: Usuario; tokenAcceso: string }> {
    const existente = await this.usuariosService.buscarPorCorreo(dto.correo);
    if (existente) {
      throw new ConflictException('Ya existe un usuario con este correo.');
    }
    const rondas = Number(this.configuracion.get<number>('BCRYPT_RONDAS') ?? 10);
    const contrasenaHash = await bcrypt.hash(dto.contrasena, rondas);
    const usuario = await this.usuariosService.crear({
      correo: dto.correo,
      contrasenaHash,
      nombre: dto.nombreCompleto,
      barrio: dto.barrio,
      telefono: dto.telefono ?? null,
      rol: RolUsuario.USUARIO,
      activo: true,
    });

    await this.notificacionesService.enviarBienvenida(
      usuario.correo,
      usuario.nombre,
      usuario.barrio,
    );

    const tokenAcceso = await this.firmar(usuario);
    const { contrasenaHash: _contrasena, ...usuarioSeguro } = usuario;
    return { usuario: usuarioSeguro as Usuario, tokenAcceso };
  }

  private async firmar(usuario: Usuario): Promise<string> {
    return this.jwtService.signAsync({
      sub: usuario.id,
      correo: usuario.correo,
      rol: usuario.rol,
    });
  }

  async iniciarSesion(
    usuario: Usuario,
  ): Promise<{ tokenAcceso: string; usuario: Usuario }> {
    const tokenAcceso = await this.firmar(usuario);
    const { contrasenaHash: _contrasena, ...usuarioSeguro } = usuario;
    return { tokenAcceso, usuario: usuarioSeguro as Usuario };
  }
}

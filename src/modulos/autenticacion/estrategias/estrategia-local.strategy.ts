import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { Strategy } from 'passport-local';
import * as bcrypt from 'bcrypt';
import { UsuariosService } from '../../usuarios/usuarios.service';

@Injectable()
export class EstrategiaLocal extends PassportStrategy(Strategy, 'local') {
  constructor(private readonly usuariosService: UsuariosService) {
    super({ usernameField: 'correo', passwordField: 'contrasena' });
  }

  async validate(correo: string, contrasena: string) {
    const usuario = await this.usuariosService.buscarPorCorreo(correo, true);
    if (
      !usuario ||
      usuario.activo !== true ||
      !(await bcrypt.compare(contrasena, usuario.contrasenaHash))
    ) {
      throw new UnauthorizedException('Credenciales invalidas.');
    }
    return usuario;
  }
}

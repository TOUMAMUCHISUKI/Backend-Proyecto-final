import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';

interface PayloadJwt {
  sub: number;
  correo: string;
  rol: string;
}

@Injectable()
export class EstrategiaJwt extends PassportStrategy(Strategy, 'jwt') {
  constructor(configuracion: ConfigService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: configuracion.getOrThrow<string>('JWT_SECRETO'),
    });
  }

  async validate(payload: PayloadJwt) {
    return { id: payload.sub, correo: payload.correo, rol: payload.rol };
  }
}

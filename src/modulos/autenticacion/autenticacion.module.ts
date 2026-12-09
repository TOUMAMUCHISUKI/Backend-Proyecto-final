import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { UsuariosModule } from '../usuarios/usuarios.module';
import { NotificacionesModule } from '../notificaciones/notificaciones.module';
import { AutenticacionController } from './autenticacion.controller';
import { AutenticacionService } from './autenticacion.service';
import { EstrategiaLocal } from './estrategias/estrategia-local.strategy';
import { EstrategiaJwt } from './estrategias/estrategia-jwt.strategy';

@Module({
  imports: [
    ConfigModule,
    PassportModule,
    UsuariosModule,
    NotificacionesModule,
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (configuracion: ConfigService) => ({
        secret: configuracion.getOrThrow<string>('JWT_SECRETO'),
        signOptions: {
          expiresIn: configuracion.get<string>('JWT_EXPIRACION') ?? '8h',
        },
      }),
    }),
  ],
  controllers: [AutenticacionController],
  providers: [AutenticacionService, EstrategiaLocal, EstrategiaJwt],
  exports: [JwtModule, AutenticacionService],
})
export class AutenticacionModule {}

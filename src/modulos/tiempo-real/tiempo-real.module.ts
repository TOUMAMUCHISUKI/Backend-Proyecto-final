import { forwardRef, Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AutenticacionModule } from '../autenticacion/autenticacion.module';
import { IntercambiosModule } from '../intercambios/intercambios.module';
import { MensajeChat } from '../intercambios/entidades/mensaje-chat.entity';
import { Usuario } from '../usuarios/entidades/usuario.entity';
import { TiempoRealController } from './tiempo-real.controller';
import { TiempoRealGateway } from './tiempo-real.gateway';

@Module({
  imports: [
    ConfigModule,
    AutenticacionModule,
    forwardRef(() => IntercambiosModule),
    TypeOrmModule.forFeature([MensajeChat, Usuario]),
  ],
  controllers: [TiempoRealController],
  providers: [TiempoRealGateway],
  exports: [TiempoRealGateway],
})
export class TiempoRealModule {}

import { forwardRef, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Articulo } from '../articulos/entidades/articulo.entity';
import { Usuario } from '../usuarios/entidades/usuario.entity';
import { NotificacionesModule } from '../notificaciones/notificaciones.module';
import { Intercambio } from './entidades/intercambio.entity';
import { MensajeChat } from './entidades/mensaje-chat.entity';
import { IntercambiosController } from './intercambios.controller';
import { IntercambiosRepository } from './repositorios/intercambios.repository';
import { IntercambiosService } from './intercambios.service';
import { TiempoRealModule } from '../tiempo-real/tiempo-real.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([Intercambio, MensajeChat, Articulo, Usuario]),
    NotificacionesModule,
    forwardRef(() => TiempoRealModule),
  ],
  controllers: [IntercambiosController],
  providers: [IntercambiosService, IntercambiosRepository],
  exports: [IntercambiosService, IntercambiosRepository],
})
export class IntercambiosModule {}

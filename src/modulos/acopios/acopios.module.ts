import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Acopio } from './entidades/acopio.entity';
import { Donacion } from './entidades/donacion.entity';
import { AcopiosController } from './acopios.controller';
import { AcopiosService } from './acopios.service';
import { NotificacionesModule } from '../notificaciones/notificaciones.module';
import { GuardiaRoles } from '../../comun/guardias/guardia-roles.guard';

@Module({
  imports: [TypeOrmModule.forFeature([Acopio, Donacion]), NotificacionesModule],
  controllers: [AcopiosController],
  providers: [AcopiosService, GuardiaRoles],
  exports: [AcopiosService],
})
export class AcopiosModule {}

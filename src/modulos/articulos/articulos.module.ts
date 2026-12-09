import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Articulo } from './entidades/articulo.entity';
import { Etiqueta } from './entidades/etiqueta.entity';
import { ArticulosController } from './articulos.controller';
import { ArticulosService } from './articulos.service';
import { GuardiaRoles } from '../../comun/guardias/guardia-roles.guard';
import { TiempoRealModule } from '../tiempo-real/tiempo-real.module';

@Module({
  imports: [TypeOrmModule.forFeature([Articulo, Etiqueta]), TiempoRealModule],
  controllers: [ArticulosController],
  providers: [ArticulosService, GuardiaRoles],
  exports: [ArticulosService],
})
export class ArticulosModule {}

import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ENTIDADES_TYPEORM } from './entidades-typeorm';
import { SemillaInicialService } from './semillas/semilla-inicial.service';

@Module({
  imports: [TypeOrmModule.forFeature(ENTIDADES_TYPEORM)],
  providers: [SemillaInicialService],
  exports: [TypeOrmModule],
})
export class BaseDatosModule {}

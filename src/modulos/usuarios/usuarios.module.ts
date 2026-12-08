import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { GuardiaRoles } from '../../comun/guardias/guardia-roles.guard';
import { Usuario } from './entidades/usuario.entity';
import { PerfilUsuario } from './entidades/perfil-usuario.entity';
import { UsuariosController } from './usuarios.controller';
import { UsuariosService } from './usuarios.service';

@Module({
  imports: [TypeOrmModule.forFeature([Usuario, PerfilUsuario])],
  controllers: [UsuariosController],
  providers: [UsuariosService, GuardiaRoles],
  exports: [UsuariosService],
})
export class UsuariosModule {}

import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { RolUsuario } from '../../comun/enumeraciones/rol-usuario.enum';
import { Usuario } from './entidades/usuario.entity';
import { PerfilUsuario } from './entidades/perfil-usuario.entity';
import { ActualizarPerfilDto } from './dtos/actualizar-perfil.dto';

@Injectable()
export class UsuariosService {
  constructor(
    @InjectRepository(Usuario)
    private readonly usuarios: Repository<Usuario>,
    @InjectRepository(PerfilUsuario)
    private readonly perfiles: Repository<PerfilUsuario>,
    @InjectDataSource()
    private readonly fuenteDatos: DataSource,
  ) {}

  async buscarPorCorreo(
    correo: string,
    incluirContrasena = false,
  ): Promise<Usuario | null> {
    const consulta = this.usuarios
      .createQueryBuilder('usuario')
      .leftJoinAndSelect('usuario.perfil', 'perfil')
      .where('usuario.correo = :correo', { correo });
    if (incluirContrasena) {
      consulta.addSelect('usuario.contrasenaHash');
    }
    return consulta.getOne();
  }

  async buscarPorId(id: number): Promise<Usuario | null> {
    return this.usuarios.findOne({
      where: { id },
      relations: { perfil: true },
    });
  }

  async crear(usuarioDatos: Partial<Usuario>): Promise<Usuario> {
    return this.fuenteDatos.transaction(async (gestor) => {
      const usuario = gestor.getRepository(Usuario).create(usuarioDatos);
      const creado = await gestor.getRepository(Usuario).save(usuario);
      const perfil = gestor.getRepository(PerfilUsuario).create({
        usuario: creado,
        biografia: null,
      });
      creado.perfil = await gestor.getRepository(PerfilUsuario).save(perfil);
      return creado;
    });
  }

  async actualizarPerfil(id: number, dto: ActualizarPerfilDto): Promise<Usuario> {
    const usuario = await this.buscarPorId(id);
    if (!usuario) {
      throw new NotFoundException('El usuario no existe.');
    }
    usuario.nombre = dto.nombreCompleto;
    usuario.barrio = dto.barrio;
    usuario.telefono = dto.telefono ?? null;
    await this.usuarios.save(usuario);

    if (!usuario.perfil) {
      usuario.perfil = this.perfiles.create({
        usuario,
        biografia: dto.biografia ?? null,
      });
    } else {
      usuario.perfil.biografia = dto.biografia ?? null;
    }
    usuario.perfil = await this.perfiles.save(usuario.perfil);
    return usuario;
  }

  async cambiarRol(id: number, rol: RolUsuario): Promise<Usuario> {
    const usuario = await this.buscarPorId(id);
    if (!usuario) {
      throw new NotFoundException('El usuario no existe.');
    }
    usuario.rol = rol;
    return this.usuarios.save(usuario);
  }

  async obtenerPerfil(id: number): Promise<{ usuario: Usuario; reputacion: number }> {
    const usuario = await this.buscarPorId(id);
    if (!usuario) {
      throw new NotFoundException('El usuario no existe.');
    }
    return { usuario, reputacion: 0 };
  }
}

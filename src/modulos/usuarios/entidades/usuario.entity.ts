import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  OneToMany,
  OneToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { RolUsuario } from '../../../comun/enumeraciones/rol-usuario.enum';
import { Articulo } from '../../articulos/entidades/articulo.entity';
import { Donacion } from '../../acopios/entidades/donacion.entity';
import { Intercambio } from '../../intercambios/entidades/intercambio.entity';
import { Notificacion } from '../../notificaciones/entidades/notificacion.entity';
import { PerfilUsuario } from './perfil-usuario.entity';

@Index('uq_usuarios_correo', ['correo'], { unique: true })
@Entity({ name: 'usuarios' })
export class Usuario {
  @PrimaryGeneratedColumn('increment')
  id!: number;

  @Column({ type: 'varchar', length: 254 })
  correo!: string;

  @Column({ name: 'contrasena_hash', type: 'varchar', length: 255, select: false })
  contrasenaHash!: string;

  @Column({ type: 'varchar', length: 120 })
  nombre!: string;

  @Column({ type: 'varchar', length: 100 })
  barrio!: string;

  @Column({ type: 'varchar', length: 30, nullable: true })
  telefono!: string | null;

  @Column({
    type: 'enum',
    enum: RolUsuario,
    default: RolUsuario.USUARIO,
  })
  rol!: RolUsuario;

  @Column({ type: 'boolean', default: true })
  activo!: boolean;

  @CreateDateColumn({ name: 'creado_en', type: 'datetime', precision: 6 })
  creadoEn!: Date;

  @UpdateDateColumn({ name: 'actualizado_en', type: 'datetime', precision: 6 })
  actualizadoEn!: Date;

  @OneToOne(() => PerfilUsuario, (perfil) => perfil.usuario)
  perfil!: PerfilUsuario | null;

  @OneToMany(() => Articulo, (articulo) => articulo.usuario)
  articulos!: Articulo[];

  @OneToMany(() => Intercambio, (intercambio) => intercambio.proponente)
  intercambiosPropuestos!: Intercambio[];

  @OneToMany(() => Intercambio, (intercambio) => intercambio.receptor)
  intercambiosRecibidos!: Intercambio[];

  @OneToMany(() => Donacion, (donacion) => donacion.usuario)
  donaciones!: Donacion[];

  @OneToMany(() => Notificacion, (notificacion) => notificacion.usuario)
  notificaciones!: Notificacion[];
}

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
import { AporteAcopio } from '../../acopios/entidades/aporte-acopio.entity';
import { PuntoAcopio } from '../../acopios/entidades/punto-acopio.entity';
import { SolicitudIntercambio } from '../../intercambios/entidades/solicitud-intercambio.entity';
import { PerfilUsuario } from './perfil-usuario.entity';

@Index('uq_usuarios_correo', ['correo'], { unique: true })
@Entity({ name: 'usuarios' })
export class Usuario {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'varchar', length: 150 })
  correo!: string;

  @Column({ name: 'contrasena_hash', type: 'varchar', length: 255, select: false })
  contrasenaHash!: string;

  @Column({
    type: 'enum',
    enum: RolUsuario,
    default: RolUsuario.VECINO,
  })
  rol!: RolUsuario;

  @Column({ type: 'boolean', default: true })
  activo!: boolean;

  @CreateDateColumn({ name: 'creado_en', type: 'datetime', precision: 6 })
  creadoEn!: Date;

  @UpdateDateColumn({ name: 'actualizado_en', type: 'datetime', precision: 6 })
  actualizadoEn!: Date;

  @OneToOne(() => PerfilUsuario, (perfil) => perfil.usuario, {
    cascade: true,
  })
  perfil!: PerfilUsuario;

  @OneToMany(() => Articulo, (articulo) => articulo.dueno)
  articulos!: Articulo[];

  @OneToMany(
    () => SolicitudIntercambio,
    (solicitud) => solicitud.solicitante,
  )
  solicitudesIntercambio!: SolicitudIntercambio[];

  @OneToMany(() => PuntoAcopio, (punto) => punto.gestor)
  puntosAcopio!: PuntoAcopio[];

  @OneToMany(() => AporteAcopio, (aporte) => aporte.vecino)
  aportesAcopio!: AporteAcopio[];
}

import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { TipoNotificacion } from '../../../comun/enumeraciones/tipo-notificacion.enum';
import { Usuario } from '../../usuarios/entidades/usuario.entity';

@Entity({ name: 'notificaciones' })
export class Notificacion {
  @PrimaryGeneratedColumn('increment')
  id!: number;

  @Column({ type: 'varchar', length: 120 })
  titulo!: string;

  @Column({ type: 'text' })
  mensaje!: string;

  @Column({ type: 'enum', enum: TipoNotificacion, default: TipoNotificacion.SISTEMA })
  tipo!: TipoNotificacion;

  @Column({ type: 'boolean', default: false })
  leida!: boolean;

  @ManyToOne(() => Usuario, (usuario) => usuario.notificaciones, {
    nullable: false,
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'usuario_id' })
  usuario!: Usuario;

  @CreateDateColumn({ name: 'creado_en', type: 'datetime', precision: 6 })
  creadoEn!: Date;
}

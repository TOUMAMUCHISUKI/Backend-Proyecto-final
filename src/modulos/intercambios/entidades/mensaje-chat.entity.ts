import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Usuario } from '../../usuarios/entidades/usuario.entity';
import { Intercambio } from './intercambio.entity';

@Entity({ name: 'mensajes_chat' })
export class MensajeChat {
  @PrimaryGeneratedColumn('increment')
  id!: number;

  @ManyToOne(() => Intercambio, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'intercambio_id' })
  intercambio!: Intercambio;

  @ManyToOne(() => Usuario, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'usuario_id' })
  usuario!: Usuario;

  @Column({ type: 'text' })
  contenido!: string;

  @CreateDateColumn({ name: 'creado_en', type: 'datetime', precision: 6 })
  creadoEn!: Date;
}

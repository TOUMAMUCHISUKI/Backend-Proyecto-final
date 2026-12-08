import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { SolicitudIntercambio } from './solicitud-intercambio.entity';
import { Usuario } from '../../usuarios/entidades/usuario.entity';

@Entity({ name: 'mensajes_chat' })
export class MensajeChat {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'varchar', length: 500 })
  contenido!: string;

  @CreateDateColumn({ name: 'enviado_en', type: 'datetime', precision: 6 })
  enviadoEn!: Date;

  @ManyToOne(() => SolicitudIntercambio, (intercambio) => intercambio.mensajes, {
    nullable: false,
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'intercambio_id' })
  intercambio!: SolicitudIntercambio;

  @ManyToOne(() => Usuario, { nullable: false })
  @JoinColumn({ name: 'remitente_id' })
  remitente!: Usuario;
}

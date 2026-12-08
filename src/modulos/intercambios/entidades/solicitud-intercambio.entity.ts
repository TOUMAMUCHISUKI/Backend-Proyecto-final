import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { EstadoIntercambio } from '../../../comun/enumeraciones/estado-intercambio.enum';
import { Articulo } from '../../articulos/entidades/articulo.entity';
import { Usuario } from '../../usuarios/entidades/usuario.entity';
import { MensajeChat } from './mensaje-chat.entity';

@Entity({ name: 'solicitudes_intercambio' })
export class SolicitudIntercambio {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'mensaje_inicial', type: 'varchar', length: 400 })
  mensajeInicial!: string;

  @Column({
    type: 'enum',
    enum: EstadoIntercambio,
    default: EstadoIntercambio.PENDIENTE,
  })
  estado!: EstadoIntercambio;

  @ManyToOne(() => Articulo, (articulo) => articulo.solicitudesIntercambio, {
    nullable: false,
  })
  @JoinColumn({ name: 'articulo_id' })
  articulo!: Articulo;

  @ManyToOne(
    () => Usuario,
    (usuario) => usuario.solicitudesIntercambio,
    { nullable: false },
  )
  @JoinColumn({ name: 'solicitante_id' })
  solicitante!: Usuario;

  @OneToMany(() => MensajeChat, (mensaje) => mensaje.intercambio)
  mensajes!: MensajeChat[];

  @CreateDateColumn({ name: 'creado_en', type: 'datetime', precision: 6 })
  creadoEn!: Date;

  @UpdateDateColumn({ name: 'actualizado_en', type: 'datetime', precision: 6 })
  actualizadoEn!: Date;
}

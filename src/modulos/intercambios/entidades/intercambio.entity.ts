import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  JoinTable,
  ManyToMany,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { EstadoIntercambio } from '../../../comun/enumeraciones/estado-intercambio.enum';
import { Articulo } from '../../articulos/entidades/articulo.entity';
import { Usuario } from '../../usuarios/entidades/usuario.entity';

@Entity({ name: 'intercambios' })
export class Intercambio {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'enum', enum: EstadoIntercambio, default: EstadoIntercambio.PENDIENTE })
  estado!: EstadoIntercambio;

  @Column({ name: 'mensaje_inicial', type: 'text', nullable: true })
  mensajeInicial!: string | null;

  @ManyToOne(() => Usuario, (usuario) => usuario.intercambiosPropuestos, {
    nullable: false,
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'proponente_id' })
  proponente!: Usuario;

  @ManyToOne(() => Usuario, (usuario) => usuario.intercambiosRecibidos, {
    nullable: false,
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'receptor_id' })
  receptor!: Usuario;

  @ManyToMany(() => Articulo, (articulo) => articulo.intercambios)
  @JoinTable({
    name: 'intercambios_articulos',
    joinColumn: { name: 'intercambio_id', referencedColumnName: 'id' },
    inverseJoinColumn: { name: 'articulo_id', referencedColumnName: 'id' },
  })
  articulos!: Articulo[];

  @CreateDateColumn({ name: 'creado_en', type: 'datetime', precision: 6 })
  creadoEn!: Date;

  @UpdateDateColumn({ name: 'actualizado_en', type: 'datetime', precision: 6 })
  actualizadoEn!: Date;
}

import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  JoinColumn,
  JoinTable,
  ManyToMany,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { EstadoArticulo } from '../../../comun/enumeraciones/estado-articulo.enum';
import { TipoArticulo } from '../../../comun/enumeraciones/tipo-articulo.enum';
import { SolicitudIntercambio } from '../../intercambios/entidades/solicitud-intercambio.entity';
import { Usuario } from '../../usuarios/entidades/usuario.entity';
import { Etiqueta } from './etiqueta.entity';

@Entity({ name: 'articulos' })
export class Articulo {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'varchar', length: 140 })
  titulo!: string;

  @Column({ type: 'text' })
  descripcion!: string;

  @Column({ type: 'enum', enum: TipoArticulo })
  tipo!: TipoArticulo;

  @Column({
    type: 'enum',
    enum: EstadoArticulo,
    default: EstadoArticulo.DISPONIBLE,
  })
  estado!: EstadoArticulo;

  @Column({ type: 'varchar', length: 100 })
  barrio!: string;

  @ManyToOne(() => Usuario, (usuario) => usuario.articulos, {
    nullable: false,
  })
  @JoinColumn({ name: 'dueno_id' })
  dueno!: Usuario;

  @ManyToMany(() => Etiqueta, (etiqueta) => etiqueta.articulos)
  @JoinTable({
    name: 'articulos_etiquetas',
    joinColumn: { name: 'articulo_id', referencedColumnName: 'id' },
    inverseJoinColumn: { name: 'etiqueta_id', referencedColumnName: 'id' },
  })
  etiquetas!: Etiqueta[];

  @OneToMany(
    () => SolicitudIntercambio,
    (solicitud) => solicitud.articulo,
  )
  solicitudesIntercambio!: SolicitudIntercambio[];

  @CreateDateColumn({ name: 'creado_en', type: 'datetime', precision: 6 })
  creadoEn!: Date;

  @UpdateDateColumn({ name: 'actualizado_en', type: 'datetime', precision: 6 })
  actualizadoEn!: Date;

  @DeleteDateColumn({
    name: 'eliminado_en',
    type: 'datetime',
    precision: 6,
  })
  eliminadoEn!: Date | null;
}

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
  DeleteDateColumn,
} from 'typeorm';
import { EstadoArticulo } from '../../../comun/enumeraciones/estado-articulo.enum';
import { Usuario } from '../../usuarios/entidades/usuario.entity';
import { Etiqueta } from './etiqueta.entity';
import { Intercambio } from '../../intercambios/entidades/intercambio.entity';
import { TipoArticulo } from '../../../comun/enumeraciones/tipo-articulo.enum';

@Entity({ name: 'articulos' })
export class Articulo {
  @PrimaryGeneratedColumn('increment')
  id!: number;

  @Column({ type: 'varchar', length: 150 })
  titulo!: string;

  @Column({ type: 'text' })
  descripcion!: string;

  @Column({
    type: 'enum',
    enum: TipoArticulo,
    default: TipoArticulo.INTERCAMBIO,
  })
  tipo!: TipoArticulo;

  @Column({ type: 'varchar', length: 100 })
  barrio!: string;

  @Column({ type: 'enum', enum: EstadoArticulo, default: EstadoArticulo.DISPONIBLE })
  estado!: EstadoArticulo;

  @ManyToOne(() => Usuario, (usuario) => usuario.articulos, {
    nullable: false,
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'usuario_id' })
  usuario!: Usuario;

  @ManyToMany(() => Etiqueta, (etiqueta) => etiqueta.articulos)
  @JoinTable({
    name: 'articulos_etiquetas',
    joinColumn: { name: 'articulo_id', referencedColumnName: 'id' },
    inverseJoinColumn: { name: 'etiqueta_id', referencedColumnName: 'id' },
  })
  etiquetas!: Etiqueta[];

  @ManyToMany(() => Intercambio, (intercambio) => intercambio.articulos)
  intercambios!: Intercambio[];

  @CreateDateColumn({ name: 'creado_en', type: 'datetime', precision: 6 })
  creadoEn!: Date;

  @UpdateDateColumn({ name: 'actualizado_en', type: 'datetime', precision: 6 })
  actualizadoEn!: Date;

  @DeleteDateColumn({ name: 'eliminado_en', nullable: true })
  eliminadoEn!: Date | null;
}

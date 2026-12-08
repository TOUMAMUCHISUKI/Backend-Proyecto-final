import {
  Column,
  Entity,
  Index,
  ManyToMany,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Articulo } from './articulo.entity';

@Index('uq_etiquetas_nombre', ['nombre'], { unique: true })
@Index('uq_etiquetas_slug', ['slug'], { unique: true })
@Entity({ name: 'etiquetas' })
export class Etiqueta {
  @PrimaryGeneratedColumn('increment')
  id!: number;

  @Column({ type: 'varchar', length: 80 })
  nombre!: string;

  @Column({ type: 'varchar', length: 80 })
  slug!: string;

  @ManyToMany(() => Articulo, (articulo) => articulo.etiquetas)
  articulos!: Articulo[];
}

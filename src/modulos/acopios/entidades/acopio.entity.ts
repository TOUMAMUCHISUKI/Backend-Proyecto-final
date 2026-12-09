import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { Donacion } from './donacion.entity';
import { Usuario } from '../../usuarios/entidades/usuario.entity';

@Entity({ name: 'acopios' })
@Index('idx_acopios_gestor_id', ['gestor'])
export class Acopio {
  @PrimaryGeneratedColumn('increment')
  id!: number;

  @Column({ type: 'varchar', length: 120 })
  nombre!: string;

  @Column({ type: 'text', nullable: true })
  descripcion!: string | null;

  @Column({ type: 'varchar', length: 255 })
  direccion!: string;

  @Column({ type: 'varchar', length: 100 })
  barrio!: string;

  @Column({
    name: 'tipo_material',
    type: 'varchar',
    length: 100,
    nullable: true,
  })
  tipoMaterial!: string | null;

  @Column({
    name: 'capacidad_maxima_kg',
    type: 'decimal',
    precision: 10,
    scale: 2,
    nullable: true,
  })
  capacidadMaximaKg!: string | null;

  @Column({
    name: 'acumulado_kg',
    type: 'decimal',
    precision: 10,
    scale: 2,
    nullable: true,
  })
  acumuladoKg!: string | null;

  @Column({ type: 'varchar', length: 30, nullable: true })
  telefono!: string | null;

  @Column({ type: 'boolean', default: true })
  activo!: boolean;

  @ManyToOne(() => Usuario, {
    nullable: true,
    onDelete: 'SET NULL',
  })
  @JoinColumn({ name: 'gestor_id' })
  gestor!: Usuario | null;

  @OneToMany(() => Donacion, (donacion) => donacion.acopio)
  donaciones!: Donacion[];

  @CreateDateColumn({ name: 'creado_en', type: 'datetime', precision: 6 })
  creadoEn!: Date;

  @UpdateDateColumn({ name: 'actualizado_en', type: 'datetime', precision: 6 })
  actualizadoEn!: Date;
}

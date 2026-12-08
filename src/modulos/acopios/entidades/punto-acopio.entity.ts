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
import { AporteAcopio } from './aporte-acopio.entity';
import { Usuario } from '../../usuarios/entidades/usuario.entity';

@Entity({ name: 'puntos_acopio' })
export class PuntoAcopio {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'varchar', length: 140 })
  nombre!: string;

  @Column({ type: 'varchar', length: 100 })
  barrio!: string;

  @Column({ name: 'direccion_referencia', type: 'varchar', length: 200 })
  direccionReferencia!: string;

  @Column({ name: 'tipo_material', type: 'varchar', length: 120 })
  tipoMaterial!: string;

  @Column({ name: 'capacidad_maxima_kg', type: 'decimal', precision: 10, scale: 2 })
  capacidadMaximaKg!: string;

  @Column({
    name: 'acumulado_kg',
    type: 'decimal',
    precision: 10,
    scale: 2,
    default: 0,
  })
  acumuladoKg!: string;

  @Column({ type: 'boolean', default: true })
  activo!: boolean;

  @ManyToOne(() => Usuario, (usuario) => usuario.puntosAcopio, {
    nullable: false,
  })
  @JoinColumn({ name: 'gestor_id' })
  gestor!: Usuario;

  @OneToMany(() => AporteAcopio, (aporte) => aporte.puntoAcopio)
  aportes!: AporteAcopio[];

  @CreateDateColumn({ name: 'creado_en', type: 'datetime', precision: 6 })
  creadoEn!: Date;

  @UpdateDateColumn({ name: 'actualizado_en', type: 'datetime', precision: 6 })
  actualizadoEn!: Date;
}

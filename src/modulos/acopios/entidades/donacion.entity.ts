import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { EstadoDonacion } from '../../../comun/enumeraciones/estado-donacion.enum';
import { Usuario } from '../../usuarios/entidades/usuario.entity';
import { Acopio } from './acopio.entity';

@Entity({ name: 'donaciones' })
export class Donacion {
  @PrimaryGeneratedColumn('increment')
  id!: number;

  @Column({ type: 'text' })
  descripcion!: string;

  @Column({ type: 'int', unsigned: true, default: 1 })
  cantidad!: number;

  @Column({
    name: 'cantidad_kg',
    type: 'decimal',
    precision: 10,
    scale: 2,
    nullable: true,
  })
  cantidadKg!: string | null;

  @Column({ type: 'enum', enum: EstadoDonacion, default: EstadoDonacion.PENDIENTE })
  estado!: EstadoDonacion;

  @Column({ name: 'recibida_en', type: 'datetime', precision: 6, nullable: true })
  recibidaEn!: Date | null;

  @ManyToOne(() => Usuario, (usuario) => usuario.donaciones, {
    nullable: true,
    onDelete: 'SET NULL',
  })
  @JoinColumn({ name: 'usuario_id' })
  usuario!: Usuario | null;

  @ManyToOne(() => Acopio, (acopio) => acopio.donaciones, {
    nullable: false,
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'acopio_id' })
  acopio!: Acopio;

  @CreateDateColumn({ name: 'creado_en', type: 'datetime', precision: 6 })
  creadoEn!: Date;

  @UpdateDateColumn({ name: 'actualizado_en', type: 'datetime', precision: 6 })
  actualizadoEn!: Date;
}

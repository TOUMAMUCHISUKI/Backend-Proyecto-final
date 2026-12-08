import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { PuntoAcopio } from './punto-acopio.entity';
import { Usuario } from '../../usuarios/entidades/usuario.entity';

@Entity({ name: 'aportes_acopio' })
export class AporteAcopio {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'cantidad_kg', type: 'decimal', precision: 10, scale: 2 })
  cantidadKg!: string;

  @Column({ type: 'varchar', length: 300 })
  descripcion!: string;

  @CreateDateColumn({ name: 'registrado_en', type: 'datetime', precision: 6 })
  registradoEn!: Date;

  @ManyToOne(() => PuntoAcopio, (punto) => punto.aportes, {
    nullable: false,
  })
  @JoinColumn({ name: 'punto_acopio_id' })
  puntoAcopio!: PuntoAcopio;

  @ManyToOne(() => Usuario, (usuario) => usuario.aportesAcopio, {
    nullable: false,
  })
  @JoinColumn({ name: 'vecino_id' })
  vecino!: Usuario;
}

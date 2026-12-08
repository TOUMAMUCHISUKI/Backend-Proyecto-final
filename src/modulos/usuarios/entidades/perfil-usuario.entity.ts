import {
  Column,
  Entity,
  JoinColumn,
  OneToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Usuario } from './usuario.entity';

@Entity({ name: 'perfiles_usuario' })
export class PerfilUsuario {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @OneToOne(() => Usuario, (usuario) => usuario.perfil, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'usuario_id' })
  usuario!: Usuario;

  @Column({ name: 'nombre_completo', type: 'varchar', length: 120 })
  nombreCompleto!: string;

  @Column({ type: 'varchar', length: 100, default: 'Centro' })
  barrio!: string;

  @Column({ type: 'varchar', length: 30, nullable: true })
  telefono!: string | null;

  @Column({ type: 'varchar', length: 300, nullable: true })
  biografia!: string | null;

  @Column({ name: 'puntaje_confianza', type: 'int', default: 0 })
  puntajeConfianza!: number;

  @Column({ name: 'intercambios_exitosos', type: 'int', default: 0 })
  intercambiosExitosos!: number;
}

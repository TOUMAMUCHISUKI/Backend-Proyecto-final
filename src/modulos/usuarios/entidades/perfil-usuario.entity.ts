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
  @PrimaryGeneratedColumn('increment')
  id!: number;

  @OneToOne(() => Usuario, (usuario) => usuario.perfil, {
    nullable: false,
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'usuario_id' })
  usuario!: Usuario;

  @Column({ type: 'text', nullable: true })
  biografia!: string | null;

  @Column({ name: 'foto_url', type: 'varchar', length: 500, nullable: true })
  fotoUrl!: string | null;

  @Column({ name: 'intercambios_exitosos', type: 'int', unsigned: true, default: 0 })
  intercambiosExitosos!: number;

  @Column({ name: 'puntaje_confianza', type: 'int', unsigned: true, default: 0 })
  puntajeConfianza!: number;
}

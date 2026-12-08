import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { EstadoIntercambio } from '../../../comun/enumeraciones/estado-intercambio.enum';
import { Intercambio } from '../entidades/intercambio.entity';
import { MensajeChat } from '../entidades/mensaje-chat.entity';
import { TipoFiltroIntercambio } from '../dtos/filtrar-intercambios.dto';

@Injectable()
export class IntercambiosRepository {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  async porUsuario(
    usuarioId: number,
    estado?: EstadoIntercambio,
    tipo: TipoFiltroIntercambio = TipoFiltroIntercambio.TODAS,
  ): Promise<Intercambio[]> {
    const repositorio = this.dataSource.getRepository(Intercambio);
    const consulta = repositorio
      .createQueryBuilder('intercambio')
      .leftJoinAndSelect('intercambio.articulo', 'articulo')
      .leftJoinAndSelect('articulo.usuario', 'dueno')
      .leftJoinAndSelect('intercambio.proponente', 'solicitante')
      .leftJoinAndSelect('intercambio.receptor', 'receptor');
    if (tipo === TipoFiltroIntercambio.ENVIADAS) {
      consulta.andWhere('intercambio.proponente.id = :usuarioId', { usuarioId });
    } else if (tipo === TipoFiltroIntercambio.RECIBIDAS) {
      consulta.andWhere('intercambio.receptor.id = :usuarioId', { usuarioId });
    } else {
      consulta.andWhere(
        '(intercambio.proponente.id = :usuarioId OR intercambio.receptor.id = :usuarioId)',
        { usuarioId },
      );
    }
    if (estado) consulta.andWhere('intercambio.estado = :estado', { estado });
    return consulta.orderBy('intercambio.creadoEn', 'DESC').getMany();
  }

  async participa(intercambioId: number, usuarioId: number): Promise<boolean> {
    const intercambio = await this.dataSource
      .getRepository(Intercambio)
      .createQueryBuilder('intercambio')
      .leftJoin('intercambio.proponente', 'proponente')
      .leftJoin('intercambio.receptor', 'receptor')
      .where('intercambio.id = :intercambioId', { intercambioId })
      .andWhere(
        '(proponente.id = :usuarioId OR receptor.id = :usuarioId)',
        { usuarioId },
      )
      .getOne();
    return Boolean(intercambio);
  }

  async mensajes(intercambioId: number): Promise<MensajeChat[]> {
    return this.dataSource
      .getRepository(MensajeChat)
      .find({
        where: { intercambio: { id: intercambioId } },
        relations: { usuario: true },
        order: { creadoEn: 'ASC' },
      });
  }
}

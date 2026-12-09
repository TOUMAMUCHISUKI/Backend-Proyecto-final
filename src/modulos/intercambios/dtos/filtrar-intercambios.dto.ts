import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional } from 'class-validator';
import { EstadoIntercambio } from '../../../comun/enumeraciones/estado-intercambio.enum';

export enum TipoFiltroIntercambio {
  ENVIADAS = 'ENVIADAS',
  RECIBIDAS = 'RECIBIDAS',
  TODAS = 'TODAS',
}

export class FiltrarIntercambiosDto {
  @ApiPropertyOptional({ enum: EstadoIntercambio })
  @IsOptional()
  @IsEnum(EstadoIntercambio)
  estado?: EstadoIntercambio;

  @ApiPropertyOptional({ enum: TipoFiltroIntercambio, default: TipoFiltroIntercambio.TODAS })
  @IsOptional()
  @IsEnum(TipoFiltroIntercambio)
  tipo?: TipoFiltroIntercambio;
}

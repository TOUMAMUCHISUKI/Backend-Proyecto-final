import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { IsEnum, IsIn, IsInt, IsOptional, IsString, Max, Min } from 'class-validator';
import { EstadoArticulo } from '../../../comun/enumeraciones/estado-articulo.enum';
import { TipoArticulo } from '../../../comun/enumeraciones/tipo-articulo.enum';

export class FiltrarArticulosDto {
  @ApiPropertyOptional({ default: 1 })
  @Transform(({ value }) => Number(value))
  @Type(() => Number)
  @IsInt()
  @Min(1)
  pagina = 1;

  @ApiPropertyOptional({ default: 10, maximum: 50 })
  @Transform(({ value }) => Number(value))
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  limite = 10;

  @ApiPropertyOptional({ enum: TipoArticulo })
  @IsOptional()
  @IsEnum(TipoArticulo)
  tipo?: TipoArticulo;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  barrio?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  etiqueta?: string;

  @ApiPropertyOptional({ enum: EstadoArticulo })
  @IsOptional()
  @IsEnum(EstadoArticulo)
  estado?: EstadoArticulo;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  busqueda?: string;

  @ApiPropertyOptional({ enum: ['creadoEn', 'titulo'] })
  @IsOptional()
  @IsIn(['creadoEn', 'titulo'])
  ordenarPor: 'creadoEn' | 'titulo' = 'creadoEn';

  @ApiPropertyOptional({ enum: ['ASC', 'DESC'] })
  @IsOptional()
  @IsIn(['ASC', 'DESC'])
  orden: 'ASC' | 'DESC' = 'DESC';
}

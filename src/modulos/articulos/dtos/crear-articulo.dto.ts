import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsArray, IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';
import { TipoArticulo } from '../../../comun/enumeraciones/tipo-articulo.enum';

export class CrearArticuloDto {
  @ApiProperty({ example: 'Canasta artesanal', maxLength: 150 })
  @IsString()
  @MaxLength(150)
  titulo!: string;

  @ApiProperty({ example: 'Canasta tejida a mano con fibra vegetal.' })
  @IsString()
  descripcion!: string;

  @ApiProperty({
    enum: TipoArticulo,
    enumName: 'TipoArticulo',
    example: TipoArticulo.INTERCAMBIO,
  })
  @IsEnum(TipoArticulo)
  tipo!: TipoArticulo;

  @ApiProperty({ example: 'Mocoa Centro', maxLength: 100 })
  @IsString()
  @MaxLength(100)
  barrio!: string;

  @ApiPropertyOptional({
    type: [String],
    description:
      'Slugs existentes consultados en GET /articulos/etiquetas/catalogo. Seleccione únicamente los valores devueltos.',
    example: ['artesanias', 'hogar'],
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  etiquetasSlugs?: string[];
}

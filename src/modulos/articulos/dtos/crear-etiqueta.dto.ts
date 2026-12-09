import { ApiProperty } from '@nestjs/swagger';
import { IsString, Matches, MaxLength } from 'class-validator';

export class CrearEtiquetaDto {
  @ApiProperty({ example: 'Artesanías', maxLength: 80 })
  @IsString()
  @MaxLength(80)
  nombre!: string;

  @ApiProperty({
    example: 'artesanias',
    description: 'Identificador URL seguro en minúsculas.',
    maxLength: 80,
  })
  @IsString()
  @MaxLength(80)
  @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, {
    message: 'El slug debe usar letras minúsculas, números y guiones.',
  })
  slug!: string;
}

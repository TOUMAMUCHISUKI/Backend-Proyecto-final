import { ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsBoolean, IsOptional } from 'class-validator';
import { CrearPuntoAcopioDto } from './crear-punto-acopio.dto';

export class ActualizarPuntoAcopioDto extends PartialType(
  CrearPuntoAcopioDto,
) {
  @ApiPropertyOptional()
  @IsOptional()
  @Transform(({ value }) =>
    value === 'true' ? true : value === 'false' ? false : value,
  )
  @IsBoolean()
  activo?: boolean;
}

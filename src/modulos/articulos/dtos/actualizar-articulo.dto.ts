import { PartialType } from '@nestjs/swagger';
import { CrearArticuloDto } from './crear-articulo.dto';

export class ActualizarArticuloDto extends PartialType(CrearArticuloDto) {}

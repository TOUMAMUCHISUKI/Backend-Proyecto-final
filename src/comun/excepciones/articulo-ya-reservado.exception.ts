import { ConflictException } from '@nestjs/common';

export class ArticuloYaReservadoException extends ConflictException {
  constructor() {
    super({
      codigo: 'ARTICULO_YA_RESERVADO',
      mensaje: 'El articulo ya fue reservado y no admite otra solicitud.',
    });
  }
}

import { ConflictException } from '@nestjs/common';

export class CapacidadAcopioExcedidaException extends ConflictException {
  readonly codigo = 'CAPACIDAD_ACOPIO_EXCEDIDA';

  constructor(capacidadDisponibleKg: number, cantidadSolicitadaKg: number) {
    super({
      statusCode: 409,
      error: 'CAPACIDAD_ACOPIO_EXCEDIDA',
      message:
        `CAPACIDAD_ACOPIO_EXCEDIDA: hay ${capacidadDisponibleKg} kg disponibles ` +
        `y se solicitaron ${cantidadSolicitadaKg} kg.`,
    });
  }
}

import { validate } from 'class-validator';
import { RegistroDto } from '../../autenticacion/dtos/registro.dto';
import { ActualizarPerfilDto } from './actualizar-perfil.dto';

function registroConTelefono(telefono: string): RegistroDto {
  return Object.assign(new RegistroDto(), {
    correo: 'vecino@example.test',
    contrasena: 'Prueba123',
    nombreCompleto: 'Vecino',
    barrio: 'Centro',
    telefono,
  });
}

function perfilConTelefono(telefono: string): ActualizarPerfilDto {
  return Object.assign(new ActualizarPerfilDto(), {
    nombreCompleto: 'Vecino',
    barrio: 'Centro',
    telefono,
  });
}

async function errorDeTelefono(valor: object) {
  const errores = await validate(valor);
  return errores.find((error) => error.property === 'telefono');
}

describe('validación de teléfono colombiano', () => {
  it('acepta exactamente 10 dígitos en registro y actualización de perfil', async () => {
    expect(await errorDeTelefono(registroConTelefono('3001234567'))).toBeUndefined();
    expect(await errorDeTelefono(perfilConTelefono('3001234567'))).toBeUndefined();
  });

  it.each(['300123456', '30012345678', '30012A4567', '+573001234567'])(
    'rechaza el formato %s en registro y perfil',
    async (telefono) => {
      expect(await errorDeTelefono(registroConTelefono(telefono))).toBeDefined();
      expect(await errorDeTelefono(perfilConTelefono(telefono))).toBeDefined();
    },
  );
});

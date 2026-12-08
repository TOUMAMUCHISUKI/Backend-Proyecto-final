import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { lastValueFrom, of } from 'rxjs';
import { InterceptorRespuesta } from './interceptor-respuesta.interceptor';

describe('InterceptorRespuesta', () => {
  const interceptor = new InterceptorRespuesta();

  it('envuelve respuestas y conserva los enlaces cuando están presentes', async () => {
    const contexto = new ExecutionContextHost([
      {},
      { statusCode: 200 },
    ]);
    const resultado = await lastValueFrom(
      interceptor.intercept(contexto, {
        handle: () =>
          of({
            datos: [{ id: 'articulo-1' }],
            _enlaces: { siguiente: '/articulos?page=2' },
          }),
      }),
    );

    expect(resultado).toEqual({
      exito: true,
      codigoEstado: 200,
      marcaTiempo: expect.any(String),
      datos: [{ id: 'articulo-1' }],
      _enlaces: { siguiente: '/articulos?page=2' },
    });
  });

  it('no envuelve respuestas 204 No Content', async () => {
    const contexto = new ExecutionContextHost([
      {},
      { statusCode: 204 },
    ]);
    const resultado = await lastValueFrom(
      interceptor.intercept(contexto, { handle: () => of(undefined) }),
    );

    expect(resultado).toBeUndefined();
  });
});

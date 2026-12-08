import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { lastValueFrom, of } from 'rxjs';
import { InterceptorHateoas } from './interceptor-hateoas.interceptor';

describe('InterceptorHateoas', () => {
  const interceptor = new InterceptorHateoas();

  it('agrega enlaces al recurso y a su colección', async () => {
    const contexto = new ExecutionContextHost([
      { path: '/api/v1/articulos' },
    ]);
    const respuesta = await lastValueFrom(
      interceptor.intercept(contexto, {
        handle: () => of({ id: 'articulo-1', titulo: 'Canasta' }),
      }),
    );

    expect(respuesta).toEqual({
      id: 'articulo-1',
      titulo: 'Canasta',
      _links: {
        self: { href: '/api/v1/articulos/articulo-1', method: 'GET' },
        collection: { href: '/api/v1/articulos', method: 'GET' },
      },
    });
  });

  it('envuelve colecciones y enlaza cada recurso', async () => {
    const contexto = new ExecutionContextHost([
      { path: '/api/v1/articulos' },
    ]);
    const respuesta = await lastValueFrom(
      interceptor.intercept(contexto, {
        handle: () => of([{ id: 'articulo-1' }]),
      }),
    );

    expect(respuesta).toEqual({
      elementos: [
        {
          id: 'articulo-1',
          _links: {
            self: { href: '/api/v1/articulos/articulo-1', method: 'GET' },
            collection: { href: '/api/v1/articulos', method: 'GET' },
          },
        },
      ],
      _links: {
        self: { href: '/api/v1/articulos', method: 'GET' },
      },
    });
  });
});

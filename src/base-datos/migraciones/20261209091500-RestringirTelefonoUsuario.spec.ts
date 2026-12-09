import { QueryRunner } from 'typeorm';
import { RestringirTelefonoUsuario20261209091500 } from './20261209091500-RestringirTelefonoUsuario';

describe('RestringirTelefonoUsuario20261209091500', () => {
  it('detiene la migración si hay teléfonos que no tienen 10 dígitos', async () => {
    const query = jest.fn().mockResolvedValue([{ total: '1' }]);
    const queryRunner = { query } as unknown as QueryRunner;

    await expect(
      new RestringirTelefonoUsuario20261209091500().up(queryRunner),
    ).rejects.toThrow('requieren revisión manual');
    expect(query).toHaveBeenCalledTimes(1);
  });

  it('reduce la columna después de comprobar que los teléfonos son compatibles', async () => {
    const query = jest
      .fn()
      .mockResolvedValueOnce([{ total: '0' }])
      .mockResolvedValueOnce(undefined);
    const queryRunner = { query } as unknown as QueryRunner;

    await new RestringirTelefonoUsuario20261209091500().up(queryRunner);

    expect(query).toHaveBeenCalledTimes(2);
    expect(query.mock.calls[1][0]).toContain('VARCHAR(10)');
  });
});

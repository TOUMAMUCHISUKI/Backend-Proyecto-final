import { ConfigService } from '@nestjs/config';
import { fuenteDatos } from '../fuente-datos';
import { SemillaInicialService } from './semilla-inicial.service';

async function ejecutar(): Promise<void> {
  await fuenteDatos.initialize();
  try {
    const semilla = new SemillaInicialService(
      fuenteDatos,
      new ConfigService(process.env),
    );
    await semilla.ejecutarSemilla();
  } finally {
    if (fuenteDatos.isInitialized) {
      await fuenteDatos.destroy();
    }
  }
}

void ejecutar().catch((error: unknown) => {
  console.error('Falló la semilla inicial de EcoTrueque Mocoa.', error);
  process.exitCode = 1;
});

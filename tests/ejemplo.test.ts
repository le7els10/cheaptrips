import { describe, expect, it } from 'vitest';
import { armarTabla } from '../src/dominio/reglas.ts';
import { FuenteDeEjemplo } from '../src/infraestructura/ejemplo/fuente.ts';
import { CONSUMO_CERRADO } from '../src/infraestructura/consumo-fijo.ts';
import { esItinerario, esTabla } from '../src/infraestructura/validar.ts';
import { HOY } from './ofertas.ts';

describe('FuenteDeEjemplo', () => {
  it('produce datos válidos que las reglas filtran y agrupan', async () => {
    const fuente = new FuenteDeEjemplo();
    const ofertas = armarTabla(await fuente.buscarOfertas(HOY), HOY);
    expect(esTabla({ consultadaEn: '2027-01-01T00:00:00Z', ofertas })).toBe(true);
    expect(ofertas.map(({ aeropuerto }) => aeropuerto)).toEqual([
      'BLB',
      'AUA',
      'LIM',
      'MIA',
      'PUJ',
      'SCL',
    ]);
    for (const oferta of ofertas) {
      expect(esItinerario(await fuente.buscarItinerario(oferta))).toBe(true);
    }
  });
});

it('el interruptor de emergencia nunca permite consultar', async () => {
  expect(await CONSUMO_CERRADO.reservar('tabla', 1, HOY)).toBe(false);
});

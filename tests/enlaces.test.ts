import { describe, expect, it } from 'vitest';
import { crearEnlace, esUrlPermitida } from '../src/infraestructura/enlaces.ts';

const VIAJE = { destino: 'LIM', salida: '2027-04-01', regreso: '2027-04-06' };
const GOOGLE = 'https://www.google.com/travel/flights?tfs=abc';

describe('crearEnlace', () => {
  it.each([
    ['P5', 'booking.wingo.com'],
    ['AV', 'booking.avianca.com'],
    ['CM', 'shopping.copaair.com'],
    ['JA', 'booking.jetsmart.com'],
    ['LA', 'www.latamairlines.com'],
  ])('%s abre %s con la ruta y las fechas', (codigo, sitio) => {
    const { url } = crearEnlace({ codigo, nombre: 'Aerolínea' }, VIAJE, GOOGLE);
    expect(new URL(url).hostname).toBe(sitio);
    expect(esUrlPermitida(url)).toBe(true);
    for (const dato of ['BAQ', ...Object.values(VIAJE)]) expect(url).toContain(dato);
  });

  it('pide a Copa los vuelos de la fecha y no su búsqueda flexible', () => {
    const { url } = crearEnlace({ codigo: 'CM', nombre: 'COPA' }, VIAJE, GOOGLE);
    expect(new URL(url).searchParams.get('flexible_dates_v2')).toBe('false');
  });

  it('usa Google Flights si no conoce la web de la aerolínea', () => {
    const enlace = crearEnlace({ codigo: 'AA', nombre: 'American' }, VIAJE, GOOGLE);
    expect(enlace).toEqual({ url: GOOGLE, sitio: 'Google Flights' });
  });
});

it.each(['javascript:alert(1)', 'http://booking.wingo.com/', 'https://wingo.com.example.com/', 1])(
  'rechaza la dirección %s',
  (url) => {
    expect(esUrlPermitida(url)).toBe(false);
  },
);

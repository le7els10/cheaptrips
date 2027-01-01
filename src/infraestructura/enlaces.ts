import type { Aerolinea, Enlace, Fecha } from '../dominio/tipos.ts';

export interface Viaje {
  readonly destino: string;
  readonly salida: Fecha;
  readonly regreso: Fecha;
}

type CrearUrl = (viaje: Viaje) => string;

const conParametros = (base: string, parametros: Record<string, string>): string =>
  `${base}?${new URLSearchParams(parametros).toString()}`;

/**
 * Búsqueda de ida y vuelta para 1 adulto en la web de cada aerolínea, por código IATA.
 * Son direcciones no documentadas: si una cambia, corrígela aquí.
 */
const URL_POR_AEROLINEA: Readonly<Record<string, CrearUrl>> = {
  P5: ({ destino, salida, regreso }) =>
    `https://booking.wingo.com/es/search/BAQ/${destino}/${salida}/${regreso}/1/0/0/0/USD/0/0`,
  AV: ({ destino, salida, regreso }) =>
    conParametros('https://booking.avianca.com/av/booking/avail', {
      tripType: 'round-trip',
      platform: 'WEBB2C',
      from: 'BAQ',
      to: destino,
      departureDate: salida,
      returnDate: regreso,
      nbAdults: '1',
      nbYoungs: '0',
      nbChildren: '0',
      nbInfants: '0',
      language: 'ES',
      pointOfSale: 'CO',
      selectedCabin: 'eco',
    }),
  CM: ({ destino, salida, regreso }) =>
    conParametros('https://shopping.copaair.com/', {
      roundtrip: 'true',
      area1: 'BAQ',
      area2: destino,
      date1: salida,
      date2: regreso,
      // Sin este valor, Copa abre su búsqueda flexible en lugar de los vuelos.
      flexible_dates_v2: 'false',
      adults: '1',
      children: '0',
      infants: '0',
      isMiles: 'false',
      advanced_air_search: 'false',
      stopover: 'false',
      sf: 'co',
      langid: 'es',
    }),
  JA: ({ destino, salida, regreso }) =>
    conParametros('https://booking.jetsmart.com/Flight/InternalSelect', {
      o1: 'BAQ',
      d1: destino,
      dd1: salida,
      dd2: regreso,
      r: 'true',
      ADT: '1',
      CHD: '0',
      INF: '0',
      s: 'true',
      mon: 'true',
      cur: 'USD',
      culture: 'es-co',
    }),
  LA: ({ destino, salida, regreso }) =>
    conParametros('https://www.latamairlines.com/co/es/ofertas-vuelos', {
      origin: 'BAQ',
      destination: destino,
      outbound: `${salida}T12:00:00.000Z`,
      inbound: `${regreso}T12:00:00.000Z`,
      adt: '1',
      chd: '0',
      inf: '0',
      trip: 'RT',
      cabin: 'Economy',
      redemption: 'false',
      sort: 'RECOMMENDED',
    }),
};

const SITIOS_PERMITIDOS: ReadonlySet<string> = new Set([
  'www.google.com',
  'booking.wingo.com',
  'booking.avianca.com',
  'shopping.copaair.com',
  'booking.jetsmart.com',
  'www.latamairlines.com',
]);

export const esUrlPermitida = (valor: unknown): valor is string => {
  if (typeof valor !== 'string' || !URL.canParse(valor)) return false;
  const { protocol, hostname } = new URL(valor);
  return protocol === 'https:' && SITIOS_PERMITIDOS.has(hostname);
};

/** Prefiere la web de la aerolínea; si no se conoce su dirección, usa la de Google Flights. */
export function crearEnlace(aerolinea: Aerolinea, viaje: Viaje, urlDeGoogle: string): Enlace {
  const crearUrl = URL_POR_AEROLINEA[aerolinea.codigo];
  return crearUrl
    ? { url: crearUrl(viaje), sitio: aerolinea.nombre }
    : { url: urlDeGoogle, sitio: 'Google Flights' };
}

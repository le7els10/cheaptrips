import type { Itinerario, Oferta } from '../src/dominio/tipos.ts';

export const HOY = '2027-01-01';

export function crearOferta(cambios: Partial<Oferta> = {}): Oferta {
  return {
    id: 'p5-aua-2027-04-04-2027-04-11',
    ciudad: 'Aruba',
    pais: 'Aruba',
    aeropuerto: 'AUA',
    precioUsd: 200,
    enlace: { url: 'https://www.google.com/travel/flights', sitio: 'Google Flights' },
    aerolinea: { codigo: 'P5', nombre: 'Wingo' },
    salida: '2027-04-04',
    regreso: '2027-04-11',
    ida: { escalas: 0, minutos: 90 },
    vuelta: null,
    ...cambios,
  };
}

export const ITINERARIO = {
  disponible: true,
  precioDeOferta: 200,
  precioUsd: 200,
  ida: { escalas: 0, minutos: 90 },
  vuelta: { escalas: 1, minutos: 300 },
} satisfies Itinerario;

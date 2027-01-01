import { diasEntre, sumarMeses } from './fechas.ts';
import type { Fecha, Oferta } from './tipos.ts';

export const LIMITES = {
  precioUsd: 600,
  mesesDeBusqueda: 10,
  estadiaMinima: 4,
  estadiaMaxima: 10,
  filas: 10,
} as const;

const CIUDAD_POR_AEROPUERTO: Readonly<Record<string, string>> = {
  BLB: 'Panamá',
  PTY: 'Panamá',
  FLL: 'Miami',
  MIA: 'Miami',
};

const normalizar = (texto: string): string =>
  texto.normalize('NFD').replace(/\p{M}/gu, '').trim().toLowerCase();

const claveDeCiudad = (oferta: Oferta): string =>
  `${normalizar(oferta.ciudad)}|${normalizar(oferta.pais)}`;

export function nombreDeCiudad(aeropuerto: string, nombre: string): string {
  return CIUDAD_POR_AEROPUERTO[aeropuerto] ?? nombre;
}

export function cumpleReglas(oferta: Oferta, hoy: Fecha): boolean {
  const estadia = diasEntre(oferta.salida, oferta.regreso);
  return (
    normalizar(oferta.pais) !== 'colombia' &&
    oferta.precioUsd > 0 &&
    oferta.precioUsd < LIMITES.precioUsd &&
    oferta.salida >= hoy &&
    oferta.salida <= sumarMeses(hoy, LIMITES.mesesDeBusqueda) &&
    estadia >= LIMITES.estadiaMinima &&
    estadia <= LIMITES.estadiaMaxima
  );
}

/** Menor precio primero; en un empate, la ida más corta. Sin dato de duración va al final. */
export function compararOfertas(a: Oferta, b: Oferta): number {
  if (a.precioUsd !== b.precioUsd) return a.precioUsd - b.precioUsd;
  const minutosA = a.ida.minutos ?? Number.MAX_SAFE_INTEGER;
  const minutosB = b.ida.minutos ?? Number.MAX_SAFE_INTEGER;
  return minutosA - minutosB;
}

export function filtrarYOrdenar(ofertas: readonly Oferta[], hoy: Fecha): Oferta[] {
  return ofertas.filter((oferta) => cumpleReglas(oferta, hoy)).sort(compararOfertas);
}

/** Conserva el orden recibido, entre ciudades y dentro de cada una. */
export function agruparPorCiudad(ofertas: readonly Oferta[]): Oferta[][] {
  return [...Map.groupBy(ofertas, claveDeCiudad).values()];
}

/** La oferta más barata de cada ciudad, en orden y sin límite de filas. */
export function seleccionarOfertas(ofertas: readonly Oferta[], hoy: Fecha): Oferta[] {
  return agruparPorCiudad(filtrarYOrdenar(ofertas, hoy)).flatMap(([barata]) => barata ?? []);
}

export function armarTabla(ofertas: readonly Oferta[], hoy: Fecha): Oferta[] {
  return seleccionarOfertas(ofertas, hoy).slice(0, LIMITES.filas);
}

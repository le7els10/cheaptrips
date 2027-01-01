import type { Fecha } from './tipos.ts';

const FORMATO = /^(\d{4})-(\d{2})-(\d{2})$/;
const MS_POR_DIA = 86_400_000;

const aFecha = (fecha: Date): Fecha => fecha.toISOString().slice(0, 10);

export function esFecha(valor: unknown): valor is Fecha {
  if (typeof valor !== 'string' || !FORMATO.test(valor)) return false;
  const fecha = new Date(`${valor}T00:00:00Z`);
  return !Number.isNaN(fecha.getTime()) && aFecha(fecha) === valor;
}

export function hoyEnColombia(ahora: Date): Fecha {
  // Colombia usa UTC-5 todo el año.
  return aFecha(new Date(ahora.getTime() - 5 * 3_600_000));
}

/** Si el mes de destino es más corto, usa su último día. */
export function sumarMeses(fecha: Fecha, meses: number): Fecha {
  const base = new Date(`${fecha}T00:00:00Z`);
  const dia = base.getUTCDate();
  base.setUTCDate(1);
  base.setUTCMonth(base.getUTCMonth() + meses);
  const ultimoDia = new Date(
    Date.UTC(base.getUTCFullYear(), base.getUTCMonth() + 1, 0),
  ).getUTCDate();
  base.setUTCDate(Math.min(dia, ultimoDia));
  return aFecha(base);
}

export function diasEntre(desde: Fecha, hasta: Fecha): number {
  return Math.round((Date.parse(hasta) - Date.parse(desde)) / MS_POR_DIA);
}

export function sumarDias(fecha: Fecha, dias: number): Fecha {
  return aFecha(new Date(Date.parse(fecha) + dias * MS_POR_DIA));
}

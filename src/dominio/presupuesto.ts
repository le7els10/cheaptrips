import type { TipoDeConsumo } from './puertos.ts';

/** El plan gratis de SerpApi da 250 consultas al mes; quedan 15 de reserva. */
export const PRESUPUESTO: Readonly<Record<TipoDeConsumo, { mes: number; dia: number }>> = {
  tabla: { mes: 65, dia: 4 },
  itinerario: { mes: 170, dia: 24 },
};

export const CONSULTAS_POR_TABLA = 1;
export const CONSULTAS_POR_ITINERARIO = 2;

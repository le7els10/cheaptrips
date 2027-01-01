import type { ControlDeConsumo } from '../dominio/puertos.ts';

/** Para los datos de ejemplo, que no gastan consultas. */
export const CONSUMO_LIBRE: ControlDeConsumo = { reservar: async () => true };

/** Interruptor de emergencia: nunca permite consultar. */
export const CONSUMO_CERRADO: ControlDeConsumo = { reservar: async () => false };

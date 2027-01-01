import type { D1Database } from '@cloudflare/workers-types';
import { PRESUPUESTO } from '../../dominio/presupuesto.ts';
import type { ControlDeConsumo, TipoDeConsumo } from '../../dominio/puertos.ts';
import type { Fecha } from '../../dominio/tipos.ts';

export class ConsumoD1 implements ControlDeConsumo {
  readonly #db: D1Database;

  constructor(db: D1Database) {
    this.#db = db;
  }

  /** Si el día alcanza pero el mes no, el día queda contado de más: falla hacia gastar menos. */
  async reservar(tipo: TipoDeConsumo, consultas: number, hoy: Fecha): Promise<boolean> {
    const { dia, mes } = PRESUPUESTO[tipo];
    return (
      (await this.#sumar(hoy, tipo, consultas, dia)) &&
      (await this.#sumar(hoy.slice(0, 7), tipo, consultas, mes))
    );
  }

  async #sumar(
    periodo: string,
    tipo: TipoDeConsumo,
    consultas: number,
    limite: number,
  ): Promise<boolean> {
    if (consultas > limite) return false;
    const fila = await this.#db
      .prepare(
        `INSERT INTO consumo (periodo, tipo, consultas) VALUES (?1, ?2, ?3)
         ON CONFLICT (periodo, tipo) DO UPDATE SET consultas = consultas + ?3
         WHERE consultas + ?3 <= ?4
         RETURNING consultas`,
      )
      .bind(periodo, tipo, consultas, limite)
      .first();
    return fila !== null;
  }
}

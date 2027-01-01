import type { DatabaseSync } from 'node:sqlite';
import { PRESUPUESTO } from '../../dominio/presupuesto.ts';
import type { ControlDeConsumo, TipoDeConsumo } from '../../dominio/puertos.ts';
import type { Fecha } from '../../dominio/tipos.ts';

export class ConsumoSqlite implements ControlDeConsumo {
  readonly #db: DatabaseSync;

  constructor(db: DatabaseSync) {
    this.#db = db;
  }

  /** Si el día alcanza pero el mes no, el día queda contado de más: falla hacia gastar menos. */
  async reservar(tipo: TipoDeConsumo, consultas: number, hoy: Fecha): Promise<boolean> {
    const { dia, mes } = PRESUPUESTO[tipo];
    return (
      this.#sumar(hoy, tipo, consultas, dia) && this.#sumar(hoy.slice(0, 7), tipo, consultas, mes)
    );
  }

  #sumar(periodo: string, tipo: TipoDeConsumo, consultas: number, limite: number): boolean {
    if (consultas > limite) return false;
    const fila = this.#db
      .prepare(
        `INSERT INTO consumo (periodo, tipo, consultas) VALUES (?1, ?2, ?3)
         ON CONFLICT (periodo, tipo) DO UPDATE SET consultas = consultas + ?3
         WHERE consultas + ?3 <= ?4
         RETURNING consultas`,
      )
      .get(periodo, tipo, consultas, limite);
    return fila !== undefined;
  }
}

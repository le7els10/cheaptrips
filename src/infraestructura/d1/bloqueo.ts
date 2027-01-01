import type { D1Database } from '@cloudflare/workers-types';
import type { Bloqueo } from '../../dominio/puertos.ts';

export class BloqueoD1 implements Bloqueo {
  readonly #db: D1Database;

  constructor(db: D1Database) {
    this.#db = db;
  }

  /** Una sola sentencia: SQLite garantiza que solo una visita recibe la fila. */
  async tomar(clave: string, ahora: number, hasta: number): Promise<boolean> {
    const fila = await this.#db
      .prepare(
        `INSERT INTO bloqueos (clave, vence_en) VALUES (?1, ?2)
         ON CONFLICT (clave) DO UPDATE SET vence_en = ?2 WHERE vence_en <= ?3
         RETURNING clave`,
      )
      .bind(clave, hasta, ahora)
      .first();
    return fila !== null;
  }

  async liberar(clave: string, disponibleEn: number): Promise<void> {
    await this.#db
      .prepare('UPDATE bloqueos SET vence_en = ? WHERE clave = ?')
      .bind(disponibleEn, clave)
      .run();
  }
}

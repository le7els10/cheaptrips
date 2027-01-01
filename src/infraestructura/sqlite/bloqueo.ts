import type { DatabaseSync } from 'node:sqlite';
import type { Bloqueo } from '../../dominio/puertos.ts';

export class BloqueoSqlite implements Bloqueo {
  readonly #db: DatabaseSync;

  constructor(db: DatabaseSync) {
    this.#db = db;
  }

  /** Una sola sentencia: SQLite garantiza que solo una visita recibe la fila. */
  async tomar(clave: string, ahora: number, hasta: number): Promise<boolean> {
    const fila = this.#db
      .prepare(
        `INSERT INTO bloqueos (clave, vence_en) VALUES (?1, ?2)
         ON CONFLICT (clave) DO UPDATE SET vence_en = ?2 WHERE vence_en <= ?3
         RETURNING clave`,
      )
      .get(clave, hasta, ahora);
    return fila !== undefined;
  }

  async liberar(clave: string, disponibleEn: number): Promise<void> {
    this.#db.prepare('UPDATE bloqueos SET vence_en = ? WHERE clave = ?').run(disponibleEn, clave);
  }
}

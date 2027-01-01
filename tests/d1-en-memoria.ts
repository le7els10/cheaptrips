import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import type { SQLInputValue } from 'node:sqlite';
import type { D1Database } from '@cloudflare/workers-types';

/** Doble de D1 sobre SQLite en memoria. Cubre solo los métodos que usa el proyecto. */
export function crearD1(): { db: D1Database; sqlite: DatabaseSync } {
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec(readFileSync('migrations/0001_inicial.sql', 'utf8'));
  const db = {
    prepare: (sql: string) => ({
      bind: (...valores: SQLInputValue[]) => ({
        first: async () => sqlite.prepare(sql).get(...valores) ?? null,
        all: async () => ({ results: sqlite.prepare(sql).all(...valores) }),
        run: async () => sqlite.prepare(sql).run(...valores),
      }),
    }),
  };
  return { db: db as unknown as D1Database, sqlite };
}

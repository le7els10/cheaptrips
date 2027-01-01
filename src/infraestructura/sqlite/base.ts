import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const ESQUEMA = `
  CREATE TABLE IF NOT EXISTS cache (
    clave TEXT PRIMARY KEY,
    contenido TEXT NOT NULL,
    vence_en INTEGER NOT NULL
  );

  -- periodo es un mes (2027-01) o un día (2027-01-31), en hora de Colombia.
  CREATE TABLE IF NOT EXISTS consumo (
    periodo TEXT NOT NULL,
    tipo TEXT NOT NULL CHECK (tipo IN ('tabla', 'itinerario')),
    consultas INTEGER NOT NULL CHECK (consultas >= 0),
    PRIMARY KEY (periodo, tipo)
  );

  CREATE TABLE IF NOT EXISTS bloqueos (
    clave TEXT PRIMARY KEY,
    vence_en INTEGER NOT NULL
  );
`;

/** `:memory:` crea una base temporal, útil en las pruebas. */
export function abrirBase(ruta: string): DatabaseSync {
  if (ruta !== ':memory:') mkdirSync(dirname(ruta), { recursive: true });
  const db = new DatabaseSync(ruta);
  db.exec('PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000;');
  db.exec(ESQUEMA);
  return db;
}

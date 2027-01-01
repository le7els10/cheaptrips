import type { DatabaseSync } from 'node:sqlite';
import type { AlmacenDeItinerarios, AlmacenDeTablas, Guardado } from '../../dominio/puertos.ts';
import type { Itinerario, Tabla } from '../../dominio/tipos.ts';
import { esItinerario, esTabla } from '../validar.ts';

const CLAVE_TABLA = 'tabla';
const PREFIJO = 'itinerario:';

interface Fila {
  readonly clave: string;
  readonly contenido: string;
  readonly vence_en: number;
}

function convertir<T>(fila: Fila, esValido: (valor: unknown) => valor is T): T | null {
  let valor: unknown;
  try {
    valor = JSON.parse(fila.contenido);
  } catch {
    valor = undefined;
  }
  if (esValido(valor)) return valor;
  console.warn(`Caché dañada en "${fila.clave}"; se ignora.`);
  return null;
}

export class AlmacenSqlite implements AlmacenDeTablas, AlmacenDeItinerarios {
  readonly #db: DatabaseSync;

  constructor(db: DatabaseSync) {
    this.#db = db;
  }

  async leerTabla(): Promise<Guardado<Tabla> | null> {
    const fila = this.#db
      .prepare('SELECT clave, contenido, vence_en FROM cache WHERE clave = ?')
      .get(CLAVE_TABLA) as Fila | undefined;
    const valor = fila && convertir(fila, esTabla);
    return valor ? { valor, venceEn: fila.vence_en } : null;
  }

  async guardarTabla(tabla: Tabla, venceEn: number): Promise<void> {
    this.#guardar(CLAVE_TABLA, tabla, venceEn);
    // La tabla no se borra: es el respaldo cuando la fuente falla.
    this.#db
      .prepare('DELETE FROM cache WHERE clave <> ? AND vence_en < ?')
      .run(CLAVE_TABLA, Date.parse(tabla.consultadaEn));
  }

  async leerItinerarios(
    ids: readonly string[],
    ahora: number,
  ): Promise<ReadonlyMap<string, Itinerario>> {
    const filas = this.#db
      .prepare(
        `SELECT clave, contenido, vence_en FROM cache
         WHERE vence_en > ? AND clave IN (SELECT value FROM json_each(?))`,
      )
      .all(ahora, JSON.stringify(ids.map((id) => PREFIJO + id))) as unknown as Fila[];

    const vigentes = new Map<string, Itinerario>();
    for (const fila of filas) {
      const itinerario = convertir(fila, esItinerario);
      if (itinerario) vigentes.set(fila.clave.slice(PREFIJO.length), itinerario);
    }
    return vigentes;
  }

  async guardarItinerario(id: string, itinerario: Itinerario, venceEn: number): Promise<void> {
    this.#guardar(PREFIJO + id, itinerario, venceEn);
  }

  #guardar(clave: string, valor: Tabla | Itinerario, venceEn: number): void {
    this.#db
      .prepare('INSERT OR REPLACE INTO cache (clave, contenido, vence_en) VALUES (?, ?, ?)')
      .run(clave, JSON.stringify(valor), venceEn);
  }
}

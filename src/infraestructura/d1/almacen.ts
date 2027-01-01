import type { D1Database } from '@cloudflare/workers-types';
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

/** Usa pocas sentencias: el plan gratis de Cloudflare permite 50 por visita. */
export class AlmacenD1 implements AlmacenDeTablas, AlmacenDeItinerarios {
  readonly #db: D1Database;

  constructor(db: D1Database) {
    this.#db = db;
  }

  async leerTabla(): Promise<Guardado<Tabla> | null> {
    const fila = await this.#db
      .prepare('SELECT clave, contenido, vence_en FROM cache WHERE clave = ?')
      .bind(CLAVE_TABLA)
      .first<Fila>();
    const valor = fila && convertir(fila, esTabla);
    return valor ? { valor, venceEn: fila.vence_en } : null;
  }

  async guardarTabla(tabla: Tabla, venceEn: number): Promise<void> {
    await this.#guardar(CLAVE_TABLA, tabla, venceEn);
    // La tabla no se borra: es el respaldo cuando la fuente falla.
    await this.#db
      .prepare('DELETE FROM cache WHERE clave <> ? AND vence_en < ?')
      .bind(CLAVE_TABLA, Date.parse(tabla.consultadaEn))
      .run();
  }

  async leerItinerarios(
    ids: readonly string[],
    ahora: number,
  ): Promise<ReadonlyMap<string, Itinerario>> {
    const { results } = await this.#db
      .prepare(
        `SELECT clave, contenido, vence_en FROM cache
         WHERE vence_en > ? AND clave IN (SELECT value FROM json_each(?))`,
      )
      .bind(ahora, JSON.stringify(ids.map((id) => PREFIJO + id)))
      .all<Fila>();

    const vigentes = new Map<string, Itinerario>();
    for (const fila of results) {
      const itinerario = convertir(fila, esItinerario);
      if (itinerario) vigentes.set(fila.clave.slice(PREFIJO.length), itinerario);
    }
    return vigentes;
  }

  guardarItinerario(id: string, itinerario: Itinerario, venceEn: number): Promise<void> {
    return this.#guardar(PREFIJO + id, itinerario, venceEn);
  }

  async #guardar(clave: string, valor: Tabla | Itinerario, venceEn: number): Promise<void> {
    await this.#db
      .prepare('INSERT OR REPLACE INTO cache (clave, contenido, vence_en) VALUES (?, ?, ?)')
      .bind(clave, JSON.stringify(valor), venceEn)
      .run();
  }
}

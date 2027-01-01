import type {
  AlmacenDeItinerarios,
  AlmacenDeTablas,
  Bloqueo,
  Guardado,
} from '../../dominio/puertos.ts';
import type { Itinerario, Tabla } from '../../dominio/tipos.ts';

/** Sirve al modo de ejemplo y a las pruebas. Se pierde al reiniciar. */
export class AlmacenEnMemoria implements AlmacenDeTablas, AlmacenDeItinerarios {
  #tabla: Guardado<Tabla> | null = null;
  readonly #itinerarios = new Map<string, Guardado<Itinerario>>();

  async leerTabla(): Promise<Guardado<Tabla> | null> {
    return this.#tabla;
  }

  async guardarTabla(valor: Tabla, venceEn: number): Promise<void> {
    this.#tabla = { valor, venceEn };
  }

  async leerItinerarios(
    ids: readonly string[],
    ahora: number,
  ): Promise<ReadonlyMap<string, Itinerario>> {
    const vigentes = new Map<string, Itinerario>();
    for (const id of ids) {
      const guardado = this.#itinerarios.get(id);
      if (guardado && guardado.venceEn > ahora) vigentes.set(id, guardado.valor);
    }
    return vigentes;
  }

  async guardarItinerario(id: string, valor: Itinerario, venceEn: number): Promise<void> {
    this.#itinerarios.set(id, { valor, venceEn });
  }
}

export class BloqueoEnMemoria implements Bloqueo {
  readonly #vencimientos = new Map<string, number>();

  async tomar(clave: string, ahora: number, hasta: number): Promise<boolean> {
    if ((this.#vencimientos.get(clave) ?? 0) > ahora) return false;
    this.#vencimientos.set(clave, hasta);
    return true;
  }

  async liberar(clave: string, disponibleEn: number): Promise<void> {
    this.#vencimientos.set(clave, disponibleEn);
  }
}

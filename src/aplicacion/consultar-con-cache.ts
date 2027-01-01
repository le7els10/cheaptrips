import type { Bloqueo, Guardado } from '../dominio/puertos.ts';

const MINUTO = 60_000;
export const VIGENCIA_MS = 12 * 60 * MINUTO;
/** Mayor que lo que tarda una actualización: la lista y, en paralelo, sus itinerarios. */
const DURACION_BLOQUEO_MS = 2 * MINUTO;
/** Tras un fallo se espera, para que las visitas no gasten el presupuesto reintentando. */
export const ESPERA_TRAS_FALLO_MS = 30 * MINUTO;

export type Resultado<T> =
  | { readonly estado: 'vigente' | 'vencido'; readonly valor: T }
  | { readonly estado: 'en-curso' | 'no-disponible' };

export interface Consulta<T> {
  readonly clave: string;
  readonly bloqueo: Bloqueo;
  leer(): Promise<Guardado<T> | null>;
  guardar(valor: T, venceEn: number): Promise<void>;
  reservar(): Promise<boolean>;
  consultar(): Promise<T>;
}

/** Devuelve lo guardado si está vigente. Si no, deja que una sola visita consulte la fuente. */
export async function consultarConCache<T>(
  consulta: Consulta<T>,
  reloj: () => number,
): Promise<Resultado<T>> {
  const anterior = await consulta.leer();
  const inicio = reloj();
  if (anterior && anterior.venceEn > inicio) return { estado: 'vigente', valor: anterior.valor };

  const respaldo = (estado: 'en-curso' | 'no-disponible'): Resultado<T> =>
    anterior ? { estado: 'vencido', valor: anterior.valor } : { estado };

  const { bloqueo, clave } = consulta;
  if (!(await bloqueo.tomar(clave, inicio, inicio + DURACION_BLOQUEO_MS))) {
    return respaldo('en-curso');
  }

  let disponibleEn = inicio + ESPERA_TRAS_FALLO_MS;
  try {
    // Otra visita pudo terminar entre la lectura y el bloqueo.
    const reciente = await consulta.leer();
    if (reciente && reciente.venceEn > reloj()) {
      disponibleEn = reloj();
      return { estado: 'vigente', valor: reciente.valor };
    }

    if (!(await consulta.reservar())) return respaldo('no-disponible');

    const valor = await consulta.consultar();
    await consulta.guardar(valor, reloj() + VIGENCIA_MS);
    disponibleEn = reloj();
    return { estado: 'vigente', valor };
  } catch (error) {
    console.error(`Falló la consulta "${clave}":`, error instanceof Error ? error.message : error);
    return respaldo('no-disponible');
  } finally {
    // Si no se puede liberar, el bloqueo vence solo; no se pierde el resultado.
    await bloqueo.liberar(clave, disponibleEn).catch(() => {
      console.warn(`No se pudo liberar el bloqueo "${clave}".`);
    });
  }
}

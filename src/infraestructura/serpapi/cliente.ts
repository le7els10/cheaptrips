import { sumarMeses } from '../../dominio/fechas.ts';
import { ErrorDeFuente } from '../../dominio/puertos.ts';
import type { FuenteDeItinerarios, FuenteDeVuelos } from '../../dominio/puertos.ts';
import { LIMITES } from '../../dominio/reglas.ts';
import type { Fecha, Itinerario, Oferta } from '../../dominio/tipos.ts';
import { convertirOpciones, convertirRespuesta } from './convertir.ts';

const URL_BASE = 'https://serpapi.com/search.json';
const TIEMPO_MAXIMO_MS = 25_000;

/** Ida y vuelta, 1 adulto, clase económica, precios en dólares. */
const COMUNES = {
  type: '1',
  travel_class: '1',
  adults: '1',
  currency: 'USD',
  hl: 'es',
  gl: 'co',
} as const;

export function parametrosDeOfertas(hoy: Fecha): Record<string, string> {
  return {
    engine: 'google_flights_deals',
    departure_id: 'BAQ',
    outbound_date: `${hoy},${sumarMeses(hoy, LIMITES.mesesDeBusqueda)}`,
    trip_length: `${LIMITES.estadiaMinima},${LIMITES.estadiaMaxima}`,
    max_price: String(LIMITES.precioUsd),
    ...COMUNES,
  };
}

function parametrosDeItinerario(oferta: Oferta): Record<string, string> {
  return {
    engine: 'google_flights',
    departure_id: 'BAQ',
    arrival_id: oferta.aeropuerto,
    outbound_date: oferta.salida,
    return_date: oferta.regreso,
    include_airlines: oferta.aerolinea.codigo,
    ...COMUNES,
  };
}

/** Hace una sola petición, sin reintentos: cada intento puede gastar una consulta. */
export async function pedirASerpApi(
  parametros: Record<string, string>,
  clave: string,
  pedir: typeof fetch = fetch,
): Promise<unknown> {
  const url = new URL(URL_BASE);
  url.search = new URLSearchParams({ ...parametros, api_key: clave }).toString();

  let respuesta: Response;
  try {
    respuesta = await pedir(url, { signal: AbortSignal.timeout(TIEMPO_MAXIMO_MS) });
  } catch (error) {
    // No se adjunta el error original: podría incluir la URL, que lleva la clave.
    const agotado = error instanceof Error && error.name === 'TimeoutError';
    throw new ErrorDeFuente(
      agotado ? 'SerpApi tardó demasiado.' : 'No se pudo conectar a SerpApi.',
    );
  }

  if (!respuesta.ok) throw new ErrorDeFuente(`SerpApi respondió con estado ${respuesta.status}.`);

  try {
    return await respuesta.json();
  } catch {
    throw new ErrorDeFuente('SerpApi devolvió una respuesta que no es JSON.');
  }
}

export class FuenteSerpApi implements FuenteDeVuelos, FuenteDeItinerarios {
  readonly #clave: string;
  readonly #pedir: typeof fetch;

  constructor(clave: string, pedir: typeof fetch = (...args) => fetch(...args)) {
    if (clave.trim() === '') throw new ErrorDeFuente('Falta la clave de SerpApi.');
    this.#clave = clave.trim();
    this.#pedir = pedir;
  }

  async buscarOfertas(hoy: Fecha): Promise<readonly Oferta[]> {
    const respuesta = await pedirASerpApi(parametrosDeOfertas(hoy), this.#clave, this.#pedir);
    const { ofertas, descartadas } = convertirRespuesta(respuesta);
    if (descartadas > 0)
      console.warn(`SerpApi: ${descartadas} ofertas descartadas por datos inválidos.`);
    return ofertas;
  }

  /** Gasta dos consultas: las opciones de ida y los regresos de la opción elegida. */
  async buscarItinerario(oferta: Oferta): Promise<Itinerario> {
    const parametros = parametrosDeItinerario(oferta);
    const { codigo } = oferta.aerolinea;
    const idas = convertirOpciones(
      await pedirASerpApi(parametros, this.#clave, this.#pedir),
      codigo,
    ).filter(({ token }) => token !== null);

    const ida =
      idas.find(
        ({ precioUsd, trayecto }) =>
          precioUsd === oferta.precioUsd && trayecto.minutos === oferta.ida.minutos,
      ) ?? idas[0];
    if (!ida?.token) return { disponible: false };

    const [vuelta] = convertirOpciones(
      await pedirASerpApi({ ...parametros, departure_token: ida.token }, this.#clave, this.#pedir),
      codigo,
    );
    if (!vuelta) return { disponible: false };

    return {
      disponible: true,
      precioDeOferta: oferta.precioUsd,
      precioUsd: vuelta.precioUsd,
      ida: ida.trayecto,
      vuelta: vuelta.trayecto,
    };
  }
}

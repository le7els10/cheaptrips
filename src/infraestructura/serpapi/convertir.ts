import { esFecha } from '../../dominio/fechas.ts';
import { ErrorDeFuente } from '../../dominio/puertos.ts';
import { nombreDeCiudad } from '../../dominio/reglas.ts';
import type { Oferta, Trayecto } from '../../dominio/tipos.ts';
import { crearEnlace, esUrlPermitida } from '../enlaces.ts';
import { enteroNoNegativo, esCodigoDeAerolinea, esObjeto, esPrecio, texto } from '../validar.ts';

export interface Conversion {
  readonly ofertas: readonly Oferta[];
  readonly descartadas: number;
}

/** Descarta también las ofertas sin una aerolínea única, porque pueden combinar varias. */
export function convertirOferta(valor: unknown): Oferta | null {
  if (!esObjeto(valor)) return null;

  const nombre = texto(valor.name);
  const pais = texto(valor.country);
  const aeropuerto = texto(valor.arrival_airport_code);
  const nombreAerolinea = texto(valor.airline);
  const {
    price: precio,
    outbound_date: salida,
    return_date: regreso,
    flight_link: urlDeGoogle,
    airline_code: codigo,
  } = valor;

  if (!nombre || !pais || !aeropuerto || !/^[A-Z]{3}$/.test(aeropuerto)) return null;
  if (!nombreAerolinea || !esCodigoDeAerolinea(codigo)) return null;
  if (!esPrecio(precio) || !esUrlPermitida(urlDeGoogle)) return null;
  if (!esFecha(salida) || !esFecha(regreso)) return null;

  const aerolinea = { codigo, nombre: nombreAerolinea };
  return {
    id: `${codigo}-${aeropuerto}-${salida}-${regreso}`.toLowerCase(),
    ciudad: nombreDeCiudad(aeropuerto, nombre),
    pais,
    aeropuerto,
    precioUsd: precio,
    enlace: crearEnlace(aerolinea, { destino: aeropuerto, salida, regreso }, urlDeGoogle),
    aerolinea,
    salida,
    regreso,
    ida: {
      escalas: enteroNoNegativo(valor.stops),
      minutos: enteroNoNegativo(valor.flight_duration) || null,
    },
    vuelta: null,
  };
}

export function convertirRespuesta(respuesta: unknown): Conversion {
  if (!esObjeto(respuesta) || !Array.isArray(respuesta.deals)) {
    throw new ErrorDeFuente('SerpApi devolvió una respuesta sin lista de ofertas.');
  }
  const ofertas = respuesta.deals.map(convertirOferta).filter((oferta) => oferta !== null);
  return { ofertas, descartadas: respuesta.deals.length - ofertas.length };
}

export interface Opcion {
  readonly precioUsd: number;
  readonly trayecto: Trayecto;
  /** Solo las opciones de ida lo traen; sirve para pedir los regresos. */
  readonly token: string | null;
}

/** El número de vuelo empieza por el código de la aerolínea que lo vende: "JA 5463". */
const esVueloDe = (vuelo: unknown, codigo: string): boolean =>
  esObjeto(vuelo) && (texto(vuelo.flight_number)?.startsWith(`${codigo} `) ?? false);

function convertirOpcion(valor: unknown, codigo: string): Opcion | null {
  if (!esObjeto(valor) || !esPrecio(valor.price)) return null;
  const { flights: vuelos } = valor;
  if (!Array.isArray(vuelos) || vuelos.length === 0) return null;
  if (!vuelos.every((vuelo) => esVueloDe(vuelo, codigo))) return null;

  return {
    precioUsd: valor.price,
    trayecto: {
      escalas: vuelos.length - 1,
      minutos: enteroNoNegativo(valor.total_duration) || null,
    },
    token: texto(valor.departure_token),
  };
}

/** Opciones operadas por completo con vuelos de la aerolínea, de la más barata a la más cara. */
export function convertirOpciones(respuesta: unknown, codigo: string): Opcion[] {
  if (!esObjeto(respuesta)) throw new ErrorDeFuente('SerpApi devolvió itinerarios inválidos.');
  const listas = [respuesta.best_flights, respuesta.other_flights].filter(Array.isArray);
  const error = texto(respuesta.error);
  // Sin resultados es una respuesta válida; cualquier otro error no debe guardarse como "no hay".
  if (listas.length === 0 && !error?.includes('returned any results')) {
    throw new ErrorDeFuente('SerpApi devolvió una respuesta sin itinerarios.');
  }
  return listas
    .flatMap((lista): unknown[] => lista)
    .map((opcion) => convertirOpcion(opcion, codigo))
    .filter((opcion) => opcion !== null)
    .sort((a, b) => a.precioUsd - b.precioUsd);
}

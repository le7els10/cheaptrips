import { esFecha } from '../dominio/fechas.ts';
import type { Itinerario, Oferta, Tabla, Trayecto } from '../dominio/tipos.ts';
import { esUrlPermitida } from './enlaces.ts';

export const esObjeto = (valor: unknown): valor is Record<string, unknown> =>
  typeof valor === 'object' && valor !== null && !Array.isArray(valor);

export const texto = (valor: unknown): string | null =>
  typeof valor === 'string' && valor.trim() !== '' ? valor.trim() : null;

export const enteroNoNegativo = (valor: unknown): number | null =>
  typeof valor === 'number' && Number.isInteger(valor) && valor >= 0 ? valor : null;

export const esPrecio = (valor: unknown): valor is number =>
  typeof valor === 'number' && Number.isFinite(valor) && valor > 0;

export const esCodigoDeAerolinea = (valor: unknown): valor is string =>
  typeof valor === 'string' && /^[A-Z0-9]{2}$/.test(valor);

const esEnteroONulo = (valor: unknown): boolean =>
  valor === null || enteroNoNegativo(valor) !== null;

const esTrayecto = (valor: unknown): valor is Trayecto =>
  esObjeto(valor) && esEnteroONulo(valor.escalas) && esEnteroONulo(valor.minutos);

export const esOferta = (valor: unknown): valor is Oferta =>
  esObjeto(valor) &&
  [valor.id, valor.ciudad, valor.pais, valor.aeropuerto].every((campo) => texto(campo) !== null) &&
  esPrecio(valor.precioUsd) &&
  esObjeto(valor.enlace) &&
  esUrlPermitida(valor.enlace.url) &&
  texto(valor.enlace.sitio) !== null &&
  esObjeto(valor.aerolinea) &&
  esCodigoDeAerolinea(valor.aerolinea.codigo) &&
  texto(valor.aerolinea.nombre) !== null &&
  esFecha(valor.salida) &&
  esFecha(valor.regreso) &&
  esTrayecto(valor.ida) &&
  (valor.vuelta === null || esTrayecto(valor.vuelta));

export const esTabla = (valor: unknown): valor is Tabla =>
  esObjeto(valor) &&
  typeof valor.consultadaEn === 'string' &&
  !Number.isNaN(Date.parse(valor.consultadaEn)) &&
  Array.isArray(valor.ofertas) &&
  valor.ofertas.every(esOferta);

export const esItinerario = (valor: unknown): valor is Itinerario =>
  esObjeto(valor) &&
  (valor.disponible === false ||
    (valor.disponible === true &&
      esPrecio(valor.precioDeOferta) &&
      esPrecio(valor.precioUsd) &&
      esTrayecto(valor.ida) &&
      esTrayecto(valor.vuelta)));

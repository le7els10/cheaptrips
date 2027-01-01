import type { Fecha, Itinerario, Oferta, Tabla } from './tipos.ts';

/** Proveedor de ofertas. Puede devolver ofertas que no cumplen las reglas de la tabla. */
export interface FuenteDeVuelos {
  buscarOfertas(hoy: Fecha): Promise<readonly Oferta[]>;
}

export interface FuenteDeItinerarios {
  /** Busca la ida y el regreso de la oferta, ambos con su misma aerolínea. */
  buscarItinerario(oferta: Oferta): Promise<Itinerario>;
}

/** Lo guardado se conserva después de vencer, para mostrarlo si la fuente falla. */
export interface Guardado<T> {
  readonly valor: T;
  readonly venceEn: number;
}

export interface AlmacenDeTablas {
  leerTabla(): Promise<Guardado<Tabla> | null>;
  guardarTabla(tabla: Tabla, venceEn: number): Promise<void>;
}

export interface AlmacenDeItinerarios {
  /** Devuelve solo los vigentes, por id de oferta. */
  leerItinerarios(ids: readonly string[], ahora: number): Promise<ReadonlyMap<string, Itinerario>>;
  guardarItinerario(id: string, itinerario: Itinerario, venceEn: number): Promise<void>;
}

export interface Bloqueo {
  /** Devuelve `true` solo a quien obtiene el bloqueo. */
  tomar(clave: string, ahora: number, hasta: number): Promise<boolean>;
  /** Nadie más puede tomarlo antes de `disponibleEn`. */
  liberar(clave: string, disponibleEn: number): Promise<void>;
}

export type TipoDeConsumo = 'tabla' | 'itinerario';

export interface ControlDeConsumo {
  /** Cuenta las consultas antes de hacerlas. `false` significa que no hay presupuesto. */
  reservar(tipo: TipoDeConsumo, consultas: number, hoy: Fecha): Promise<boolean>;
}

/** Fallo de un proveedor. Su mensaje nunca debe incluir la clave ni la URL consultada. */
export class ErrorDeFuente extends Error {
  override readonly name = 'ErrorDeFuente';
}

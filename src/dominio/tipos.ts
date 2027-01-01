/** Fecha de calendario en formato AAAA-MM-DD, sin hora ni zona. */
export type Fecha = string;

/** `null` significa "sin dato"; nunca se reemplaza por 0 o false. */
export interface Trayecto {
  readonly escalas: number | null;
  readonly minutos: number | null;
}

export interface Aerolinea {
  /** Código IATA de dos caracteres, como P5 o AV. */
  readonly codigo: string;
  readonly nombre: string;
}

export interface Enlace {
  readonly url: string;
  /** Nombre del sitio que abre: la aerolínea o, si no hay enlace directo, Google Flights. */
  readonly sitio: string;
}

export interface Oferta {
  readonly id: string;
  readonly ciudad: string;
  readonly pais: string;
  readonly aeropuerto: string;
  readonly precioUsd: number;
  readonly enlace: Enlace;
  readonly aerolinea: Aerolinea;
  readonly salida: Fecha;
  readonly regreso: Fecha;
  readonly ida: Trayecto;
  /** `null` si todavía no se pudo confirmar el regreso con la misma aerolínea. */
  readonly vuelta: Trayecto | null;
}

export interface Tabla {
  /** Instante de la consulta en ISO 8601, UTC. */
  readonly consultadaEn: string;
  readonly ofertas: readonly Oferta[];
}

/** Resultado de buscar una oferta con la misma aerolínea en la ida y en el regreso. */
export type Itinerario =
  | {
      readonly disponible: true;
      /** Precio que tenía la oferta al confirmarla. */
      readonly precioDeOferta: number;
      readonly precioUsd: number;
      readonly ida: Trayecto;
      readonly vuelta: Trayecto;
    }
  | { readonly disponible: false };

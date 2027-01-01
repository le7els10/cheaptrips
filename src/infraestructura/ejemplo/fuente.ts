import { sumarDias } from '../../dominio/fechas.ts';
import type { FuenteDeItinerarios, FuenteDeVuelos } from '../../dominio/puertos.ts';
import type { Aerolinea, Fecha, Itinerario, Oferta } from '../../dominio/tipos.ts';

interface Ejemplo {
  readonly ciudad: string;
  readonly pais: string;
  readonly aeropuerto: string;
  readonly precioUsd: number;
  readonly aerolinea: Aerolinea;
  readonly enDias: number;
  readonly estadia: number;
  readonly escalas: number;
  readonly minutos: number;
}

const NORTE = { codigo: 'X1', nombre: 'Aerolínea Norte' };
const SUR = { codigo: 'X2', nombre: 'Aerolínea Sur' };
const ANDINA = { codigo: 'X3', nombre: 'Aerolínea Andina' };

/** Datos inventados. Incluyen casos que las reglas deben descartar o agrupar. */
const EJEMPLOS: readonly Ejemplo[] = [
  {
    ciudad: 'Cartagena',
    pais: 'Colombia',
    aeropuerto: 'CTG',
    precioUsd: 50,
    aerolinea: NORTE,
    enDias: 20,
    estadia: 5,
    escalas: 0,
    minutos: 45,
  },
  {
    ciudad: 'Panamá',
    pais: 'Panamá',
    aeropuerto: 'BLB',
    precioUsd: 150,
    aerolinea: NORTE,
    enDias: 40,
    estadia: 7,
    escalas: 0,
    minutos: 80,
  },
  {
    ciudad: 'Panamá',
    pais: 'Panamá',
    aeropuerto: 'PTY',
    precioUsd: 310,
    aerolinea: SUR,
    enDias: 15,
    estadia: 6,
    escalas: 0,
    minutos: 85,
  },
  {
    ciudad: 'Aruba',
    pais: 'Aruba',
    aeropuerto: 'AUA',
    precioUsd: 185,
    aerolinea: NORTE,
    enDias: 90,
    estadia: 7,
    escalas: 0,
    minutos: 75,
  },
  {
    ciudad: 'Lima',
    pais: 'Perú',
    aeropuerto: 'LIM',
    precioUsd: 340,
    aerolinea: ANDINA,
    enDias: 60,
    estadia: 9,
    escalas: 1,
    minutos: 790,
  },
  {
    ciudad: 'Miami',
    pais: 'Estados Unidos',
    aeropuerto: 'MIA',
    precioUsd: 355,
    aerolinea: SUR,
    enDias: 25,
    estadia: 5,
    escalas: 0,
    minutos: 175,
  },
  {
    ciudad: 'Punta Cana',
    pais: 'República Dominicana',
    aeropuerto: 'PUJ',
    precioUsd: 395,
    aerolinea: ANDINA,
    enDias: 55,
    estadia: 7,
    escalas: 1,
    minutos: 330,
  },
  {
    ciudad: 'Santiago',
    pais: 'Chile',
    aeropuerto: 'SCL',
    precioUsd: 430,
    aerolinea: ANDINA,
    enDias: 120,
    estadia: 10,
    escalas: 2,
    minutos: 950,
  },
  {
    ciudad: 'Madrid',
    pais: 'España',
    aeropuerto: 'MAD',
    precioUsd: 780,
    aerolinea: SUR,
    enDias: 100,
    estadia: 10,
    escalas: 1,
    minutos: 840,
  },
];

export class FuenteDeEjemplo implements FuenteDeVuelos, FuenteDeItinerarios {
  async buscarOfertas(hoy: Fecha): Promise<readonly Oferta[]> {
    return EJEMPLOS.map(({ enDias, estadia, escalas, minutos, ...datos }) => {
      const salida = sumarDias(hoy, enDias);
      const regreso = sumarDias(salida, estadia);
      return {
        ...datos,
        id: `${datos.aerolinea.codigo}-${datos.aeropuerto}-${salida}-${regreso}`.toLowerCase(),
        enlace: { url: 'https://www.google.com/travel/flights', sitio: 'Google Flights' },
        salida,
        regreso,
        ida: { escalas, minutos },
        vuelta: null,
      };
    });
  }

  async buscarItinerario({ precioUsd, ida }: Oferta): Promise<Itinerario> {
    return {
      disponible: true,
      precioDeOferta: precioUsd,
      precioUsd,
      ida,
      vuelta: { escalas: ida.escalas, minutos: (ida.minutos ?? 0) + 25 },
    };
  }
}

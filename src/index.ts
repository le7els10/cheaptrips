import type { D1Database, ExecutionContext } from '@cloudflare/workers-types';
import { obtenerTabla } from './aplicacion/obtener-tabla.ts';
import { atender } from './http/api.ts';
import type { Servicios } from './http/api.ts';
import type { Limitador } from './http/limitador.ts';
import { CONSUMO_CERRADO, CONSUMO_LIBRE } from './infraestructura/consumo-fijo.ts';
import { AlmacenD1 } from './infraestructura/d1/almacen.ts';
import { BloqueoD1 } from './infraestructura/d1/bloqueo.ts';
import { ConsumoD1 } from './infraestructura/d1/consumo.ts';
import { FuenteDeEjemplo } from './infraestructura/ejemplo/fuente.ts';
import { AlmacenEnMemoria, BloqueoEnMemoria } from './infraestructura/memoria/almacen.ts';
import { FuenteSerpApi } from './infraestructura/serpapi/cliente.ts';

interface Entorno {
  readonly DB: D1Database;
  readonly LIMITE_API: Limitador;
  readonly CONSULTAS_ACTIVAS?: string;
  readonly SERPAPI_API_KEY?: string;
}

const reloj = () => Date.now();

const fuenteDeEjemplo = new FuenteDeEjemplo();
const EJEMPLO = {
  fuente: fuenteDeEjemplo,
  fuenteDeItinerarios: fuenteDeEjemplo,
  almacen: new AlmacenEnMemoria(),
  bloqueo: new BloqueoEnMemoria(),
  consumo: CONSUMO_LIBRE,
  reloj,
};

/** Único lugar donde se eligen las piezas concretas. */
function conectar(entorno: Entorno): Servicios {
  const clave = entorno.SERPAPI_API_KEY?.trim();
  const serpApi = clave ? new FuenteSerpApi(clave) : null;
  const piezas = serpApi
    ? {
        fuente: serpApi,
        fuenteDeItinerarios: serpApi,
        almacen: new AlmacenD1(entorno.DB),
        bloqueo: new BloqueoD1(entorno.DB),
        // Solo "true" permite gastar consultas: un valor mal escrito las detiene.
        consumo: entorno.CONSULTAS_ACTIVAS === 'true' ? new ConsumoD1(entorno.DB) : CONSUMO_CERRADO,
        reloj,
      }
    : EJEMPLO;

  return {
    esEjemplo: serpApi === null,
    limitador: entorno.LIMITE_API,
    obtenerTabla: () => obtenerTabla(piezas),
  };
}

export default {
  fetch(peticion: Request, entorno: Entorno, contexto: ExecutionContext): Promise<Response> {
    const respuesta = atender(peticion, conectar(entorno));
    // Si el visitante cierra la página, la consulta ya pagada termina y se guarda.
    contexto.waitUntil(respuesta);
    return respuesta;
  },
};

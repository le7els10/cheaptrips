import { fileURLToPath } from 'node:url';
import { obtenerTabla } from './aplicacion/obtener-tabla.ts';
import type { DependenciasDeTabla } from './aplicacion/obtener-tabla.ts';
import { leerConfiguracion } from './configuracion.ts';
import type { Configuracion } from './configuracion.ts';
import { crearEstaticos } from './http/estaticos.ts';
import { LimitadorPorMinuto } from './http/limitador.ts';
import { crearServidor } from './http/servidor.ts';
import { CONSUMO_CERRADO, CONSUMO_LIBRE } from './infraestructura/consumo-fijo.ts';
import { FuenteDeEjemplo } from './infraestructura/ejemplo/fuente.ts';
import { AlmacenEnMemoria, BloqueoEnMemoria } from './infraestructura/memoria/almacen.ts';
import { FuenteSerpApi } from './infraestructura/serpapi/cliente.ts';
import { AlmacenSqlite } from './infraestructura/sqlite/almacen.ts';
import { abrirBase } from './infraestructura/sqlite/base.ts';
import { BloqueoSqlite } from './infraestructura/sqlite/bloqueo.ts';
import { ConsumoSqlite } from './infraestructura/sqlite/consumo.ts';

const PETICIONES_POR_MINUTO = { total: 300, api: 60 };

/** Único lugar donde se eligen las piezas concretas. */
function conectar({
  claveSerpApi,
  consultasActivas,
  rutaDeBase,
}: Configuracion): DependenciasDeTabla {
  const reloj = Date.now;
  if (claveSerpApi === null) {
    const ejemplo = new FuenteDeEjemplo();
    return {
      fuente: ejemplo,
      fuenteDeItinerarios: ejemplo,
      almacen: new AlmacenEnMemoria(),
      bloqueo: new BloqueoEnMemoria(),
      consumo: CONSUMO_LIBRE,
      reloj,
    };
  }
  const serpApi = new FuenteSerpApi(claveSerpApi);
  const db = abrirBase(rutaDeBase);
  return {
    fuente: serpApi,
    fuenteDeItinerarios: serpApi,
    almacen: new AlmacenSqlite(db),
    bloqueo: new BloqueoSqlite(db),
    consumo: consultasActivas ? new ConsumoSqlite(db) : CONSUMO_CERRADO,
    reloj,
  };
}

const configuracion = leerConfiguracion(process.env);
const esEjemplo = configuracion.claveSerpApi === null;
const dependencias = conectar(configuracion);

const servidor = crearServidor({
  servicios: {
    esEjemplo,
    limitador: new LimitadorPorMinuto(PETICIONES_POR_MINUTO.api),
    obtenerTabla: () => obtenerTabla(dependencias),
  },
  estaticos: crearEstaticos(fileURLToPath(new URL('../public', import.meta.url))),
  limitador: new LimitadorPorMinuto(PETICIONES_POR_MINUTO.total),
});

servidor.listen(configuracion.puerto, configuracion.host, () => {
  const datos = esEjemplo ? 'datos de ejemplo' : 'precios reales';
  console.log(`Página lista en http://localhost:${configuracion.puerto} con ${datos}.`);
});

// Al desplegar una versión nueva, termina las respuestas en curso antes de salir.
process.once('SIGTERM', () => {
  servidor.close(() => process.exit(0));
});

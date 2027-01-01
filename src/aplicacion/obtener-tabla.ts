import { hoyEnColombia } from '../dominio/fechas.ts';
import { CONSULTAS_POR_TABLA } from '../dominio/presupuesto.ts';
import type { AlmacenDeTablas, Bloqueo, FuenteDeVuelos } from '../dominio/puertos.ts';
import { armarTabla, filtrarYOrdenar } from '../dominio/reglas.ts';
import type { Tabla } from '../dominio/tipos.ts';
import { confirmarItinerarios } from './confirmar-itinerarios.ts';
import type { DependenciasDeItinerarios } from './confirmar-itinerarios.ts';
import { consultarConCache } from './consultar-con-cache.ts';
import type { Resultado } from './consultar-con-cache.ts';

export interface DependenciasDeTabla extends DependenciasDeItinerarios {
  readonly fuente: FuenteDeVuelos;
  readonly almacen: AlmacenDeTablas & DependenciasDeItinerarios['almacen'];
  readonly bloqueo: Bloqueo;
}

export function obtenerTabla(deps: DependenciasDeTabla): Promise<Resultado<Tabla>> {
  const ahora = new Date(deps.reloj());
  const hoy = hoyEnColombia(ahora);

  return consultarConCache<Tabla>(
    {
      clave: 'tabla',
      bloqueo: deps.bloqueo,
      leer: () => deps.almacen.leerTabla(),
      guardar: (tabla, venceEn) => deps.almacen.guardarTabla(tabla, venceEn),
      reservar: () => deps.consumo.reservar('tabla', CONSULTAS_POR_TABLA, hoy),
      consultar: async () => {
        const candidatas = filtrarYOrdenar(await deps.fuente.buscarOfertas(hoy), hoy);
        const confirmadas = await confirmarItinerarios(candidatas, hoy, deps);
        // El precio confirmado puede ser otro: se aplican las reglas de nuevo.
        return { consultadaEn: ahora.toISOString(), ofertas: armarTabla(confirmadas, hoy) };
      },
    },
    deps.reloj,
  );
}

import { CONSULTAS_POR_ITINERARIO } from '../dominio/presupuesto.ts';
import type {
  AlmacenDeItinerarios,
  ControlDeConsumo,
  FuenteDeItinerarios,
} from '../dominio/puertos.ts';
import { agruparPorCiudad, LIMITES } from '../dominio/reglas.ts';
import type { Fecha, Itinerario, Oferta } from '../dominio/tipos.ts';

const DIA_MS = 86_400_000;
/** Los horarios cambian poco: guardar el itinerario evita pagarlo en cada actualización. */
export const VIGENCIA_ITINERARIO_MS = 14 * DIA_MS;

export interface DependenciasDeItinerarios {
  readonly fuenteDeItinerarios: FuenteDeItinerarios;
  readonly almacen: AlmacenDeItinerarios;
  readonly consumo: ControlDeConsumo;
  readonly reloj: () => number;
}

/** Un precio confirmado solo vale mientras la oferta conserve el precio de entonces. */
function completar(oferta: Oferta, itinerario: Itinerario & { disponible: true }): Oferta {
  const { precioDeOferta, precioUsd, ida, vuelta } = itinerario;
  return {
    ...oferta,
    precioUsd: oferta.precioUsd === precioDeOferta ? precioUsd : oferta.precioUsd,
    ida,
    vuelta,
  };
}

/**
 * Completa el regreso de las ofertas más baratas, hasta llenar la tabla.
 * Si una ciudad no tiene regreso con la misma aerolínea, prueba su siguiente oferta.
 */
export async function confirmarItinerarios(
  candidatas: readonly Oferta[],
  hoy: Fecha,
  deps: DependenciasDeItinerarios,
): Promise<Oferta[]> {
  const guardados = await deps.almacen.leerItinerarios(
    candidatas.map(({ id }) => id),
    deps.reloj(),
  );
  let hayPresupuesto = true;

  /** `null`: no se pudo averiguar; la oferta se muestra sin confirmar. */
  async function averiguar(oferta: Oferta): Promise<Itinerario | null> {
    const guardado = guardados.get(oferta.id);
    if (guardado) return guardado;
    if (!hayPresupuesto) return null;
    try {
      hayPresupuesto = await deps.consumo.reservar('itinerario', CONSULTAS_POR_ITINERARIO, hoy);
      if (!hayPresupuesto) return null;
      const itinerario = await deps.fuenteDeItinerarios.buscarItinerario(oferta);
      await deps.almacen.guardarItinerario(
        oferta.id,
        itinerario,
        deps.reloj() + VIGENCIA_ITINERARIO_MS,
      );
      return itinerario;
    } catch (error) {
      console.error(
        `No se confirmó "${oferta.id}":`,
        error instanceof Error ? error.message : error,
      );
      return null;
    }
  }

  async function elegir(ofertasDeCiudad: readonly Oferta[]): Promise<Oferta | null> {
    for (const oferta of ofertasDeCiudad) {
      const itinerario = await averiguar(oferta);
      if (itinerario === null) return oferta;
      if (itinerario.disponible) return completar(oferta, itinerario);
    }
    return null;
  }

  const ciudades = agruparPorCiudad(candidatas);
  const elegidas: Oferta[] = [];
  while (ciudades.length > 0 && elegidas.length < LIMITES.filas) {
    const grupo = ciudades.splice(0, LIMITES.filas - elegidas.length);
    const resultado = await Promise.all(grupo.map(elegir));
    elegidas.push(...resultado.filter((oferta) => oferta !== null));
  }
  return elegidas;
}

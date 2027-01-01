import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ESPERA_TRAS_FALLO_MS, VIGENCIA_MS } from '../src/aplicacion/consultar-con-cache.ts';
import { VIGENCIA_ITINERARIO_MS } from '../src/aplicacion/confirmar-itinerarios.ts';
import { obtenerTabla } from '../src/aplicacion/obtener-tabla.ts';
import { ErrorDeFuente } from '../src/dominio/puertos.ts';
import type { ControlDeConsumo, FuenteDeItinerarios } from '../src/dominio/puertos.ts';
import type { Oferta } from '../src/dominio/tipos.ts';
import { AlmacenEnMemoria, BloqueoEnMemoria } from '../src/infraestructura/memoria/almacen.ts';
import { crearOferta, ITINERARIO } from './ofertas.ts';

function preparar() {
  let ahora = Date.parse('2027-01-01T15:00:00Z');
  return {
    fuente: {
      buscarOfertas: vi.fn(async (): Promise<Oferta[]> => [crearOferta()]),
    },
    fuenteDeItinerarios: {
      buscarItinerario: vi.fn<FuenteDeItinerarios['buscarItinerario']>(async (oferta) => ({
        ...ITINERARIO,
        precioDeOferta: oferta.precioUsd,
        precioUsd: oferta.precioUsd,
      })),
    },
    almacen: new AlmacenEnMemoria(),
    bloqueo: new BloqueoEnMemoria(),
    consumo: { reservar: vi.fn<ControlDeConsumo['reservar']>(async () => true) },
    reloj: () => ahora,
    avanzar: (ms: number) => {
      ahora += ms;
    },
  };
}

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});

describe('obtenerTabla', () => {
  it('gasta una consulta en dos visitas seguidas', async () => {
    const deps = preparar();
    await obtenerTabla(deps);
    deps.avanzar(VIGENCIA_MS - 1);
    expect(await obtenerTabla(deps)).toMatchObject({ estado: 'vigente' });
    expect(deps.fuente.buscarOfertas).toHaveBeenCalledTimes(1);
  });

  it('vuelve a consultar cuando la tabla vence', async () => {
    const deps = preparar();
    await obtenerTabla(deps);
    deps.avanzar(VIGENCIA_MS);
    await obtenerTabla(deps);
    expect(deps.fuente.buscarOfertas).toHaveBeenCalledTimes(2);
  });

  it('gasta una consulta en visitas simultáneas', async () => {
    const deps = preparar();
    const estados = await Promise.all(Array.from({ length: 20 }, () => obtenerTabla(deps)));
    expect(deps.fuente.buscarOfertas).toHaveBeenCalledTimes(1);
    expect(estados.filter(({ estado }) => estado === 'vigente')).toHaveLength(1);
    expect(estados.filter(({ estado }) => estado === 'en-curso')).toHaveLength(19);
  });

  it('no consulta si otra visita terminó justo antes de tomar el bloqueo', async () => {
    const deps = preparar();
    await obtenerTabla(deps);
    vi.spyOn(deps.almacen, 'leerTabla').mockResolvedValueOnce(null);
    expect(await obtenerTabla(deps)).toMatchObject({ estado: 'vigente' });
    expect(deps.fuente.buscarOfertas).toHaveBeenCalledTimes(1);
  });

  it('muestra la última tabla si la fuente falla y espera antes de reintentar', async () => {
    const deps = preparar();
    await obtenerTabla(deps);
    deps.avanzar(VIGENCIA_MS);
    deps.fuente.buscarOfertas.mockRejectedValueOnce(new ErrorDeFuente('fallo'));
    expect(await obtenerTabla(deps)).toMatchObject({ estado: 'vencido' });
    expect(await obtenerTabla(deps)).toMatchObject({ estado: 'vencido' });
    expect(deps.fuente.buscarOfertas).toHaveBeenCalledTimes(2);
    deps.avanzar(ESPERA_TRAS_FALLO_MS);
    expect(await obtenerTabla(deps)).toMatchObject({ estado: 'vigente' });
  });

  it('sin presupuesto no consulta y muestra la última tabla', async () => {
    const deps = preparar();
    await obtenerTabla(deps);
    deps.avanzar(VIGENCIA_MS);
    deps.consumo.reservar.mockResolvedValue(false);
    expect(await obtenerTabla(deps)).toMatchObject({ estado: 'vencido' });
    expect(deps.fuente.buscarOfertas).toHaveBeenCalledTimes(1);
  });

  it('si falla el contador de consumo no consulta', async () => {
    const deps = preparar();
    deps.consumo.reservar.mockRejectedValue(new Error('la base no responde'));
    expect(await obtenerTabla(deps)).toEqual({ estado: 'no-disponible' });
    expect(deps.fuente.buscarOfertas).not.toHaveBeenCalled();
  });

  it('no pierde el resultado si falla al liberar el bloqueo', async () => {
    const deps = preparar();
    vi.spyOn(deps.bloqueo, 'liberar').mockRejectedValue(new Error('la base no responde'));
    expect(await obtenerTabla(deps)).toMatchObject({ estado: 'vigente' });
  });
});

describe('itinerarios con la misma aerolínea', () => {
  const ciudades = (cantidad: number) =>
    Array.from({ length: cantidad }, (_, i) =>
      crearOferta({ id: `p5-${i}`, ciudad: `Ciudad ${i}`, precioUsd: 200 + i }),
    );
  const leerOfertas = async (deps: ReturnType<typeof preparar>) => {
    const resultado = await obtenerTabla(deps);
    return 'valor' in resultado ? resultado.valor.ofertas : [];
  };

  it('precarga el regreso y lo reutiliza al actualizar la tabla', async () => {
    const deps = preparar();
    expect(await leerOfertas(deps)).toMatchObject([{ vuelta: ITINERARIO.vuelta }]);
    deps.avanzar(VIGENCIA_MS);
    expect(await leerOfertas(deps)).toMatchObject([{ vuelta: ITINERARIO.vuelta }]);
    expect(deps.fuenteDeItinerarios.buscarItinerario).toHaveBeenCalledTimes(1);
    deps.avanzar(VIGENCIA_ITINERARIO_MS);
    await obtenerTabla(deps);
    expect(deps.fuenteDeItinerarios.buscarItinerario).toHaveBeenCalledTimes(2);
  });

  it('solo confirma las ofertas que caben en la tabla', async () => {
    const deps = preparar();
    deps.fuente.buscarOfertas.mockResolvedValue(ciudades(15));
    expect(await leerOfertas(deps)).toHaveLength(10);
    expect(deps.fuenteDeItinerarios.buscarItinerario).toHaveBeenCalledTimes(10);
  });

  it('cambia una oferta sin regreso por la siguiente de la ciudad o por otra ciudad', async () => {
    const deps = preparar();
    deps.fuente.buscarOfertas.mockResolvedValue([
      ...ciudades(11),
      crearOferta({ id: 'av-0', ciudad: 'Ciudad 0', precioUsd: 250 }),
    ]);
    deps.fuenteDeItinerarios.buscarItinerario.mockImplementation(async ({ id, precioUsd }) =>
      id === 'p5-0' || id === 'p5-1'
        ? { disponible: false }
        : { ...ITINERARIO, precioDeOferta: precioUsd, precioUsd },
    );
    const ids = (await leerOfertas(deps)).map(({ id }) => id);
    expect(ids).toHaveLength(10);
    expect(ids).toContain('av-0');
    expect(ids).toContain('p5-10');
    expect(ids).not.toContain('p5-0');
    expect(ids).not.toContain('p5-1');
  });

  it('usa el precio confirmado, reordena y descarta lo que llega a 600', async () => {
    const deps = preparar();
    deps.fuente.buscarOfertas.mockResolvedValue(ciudades(3));
    const precios: Record<string, number> = { 'p5-0': 400, 'p5-1': 600, 'p5-2': 202 };
    deps.fuenteDeItinerarios.buscarItinerario.mockImplementation(async ({ id, precioUsd }) => ({
      ...ITINERARIO,
      precioDeOferta: precioUsd,
      precioUsd: precios[id] ?? precioUsd,
    }));
    expect(await leerOfertas(deps)).toMatchObject([
      { id: 'p5-2', precioUsd: 202 },
      { id: 'p5-0', precioUsd: 400 },
    ]);
  });

  it('usa el precio nuevo si la oferta cambió después de confirmarla', async () => {
    const deps = preparar();
    await obtenerTabla(deps);
    deps.avanzar(VIGENCIA_MS);
    deps.fuente.buscarOfertas.mockResolvedValue([crearOferta({ precioUsd: 180 })]);
    expect(await leerOfertas(deps)).toMatchObject([{ precioUsd: 180 }]);
  });

  it('sin presupuesto o con un fallo muestra la oferta sin confirmar', async () => {
    const sinPresupuesto = preparar();
    sinPresupuesto.consumo.reservar.mockImplementation(async (tipo) => tipo === 'tabla');
    expect(await leerOfertas(sinPresupuesto)).toMatchObject([{ vuelta: null }]);
    expect(sinPresupuesto.fuenteDeItinerarios.buscarItinerario).not.toHaveBeenCalled();

    const conFallo = preparar();
    conFallo.fuenteDeItinerarios.buscarItinerario.mockRejectedValue(new ErrorDeFuente('fallo'));
    expect(await leerOfertas(conFallo)).toMatchObject([{ vuelta: null }]);
  });
});

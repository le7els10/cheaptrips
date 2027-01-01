import { describe, expect, it, vi } from 'vitest';
import { atender } from '../src/http/api.ts';
import type { Servicios } from '../src/http/api.ts';
import { claveDeVisitante, LimitadorPorMinuto } from '../src/http/limitador.ts';
import { crearOferta } from './ofertas.ts';

const tabla = { consultadaEn: '2027-01-01T15:00:00.000Z', ofertas: [crearOferta()] };
const limitador = (success: boolean) => ({ permitir: vi.fn(() => success) });

function servicios(cambios: Partial<Servicios> = {}) {
  return {
    esEjemplo: false,
    limitador: limitador(true),
    obtenerTabla: vi.fn<Servicios['obtenerTabla']>(async () => ({
      estado: 'vigente',
      valor: tabla,
    })),
    ...cambios,
  };
}
const pedir = (ruta: string, method = 'GET') =>
  new Request(`https://example.com${ruta}`, { method });

describe('atender', () => {
  it('responde la tabla', async () => {
    const respuesta = await atender(pedir('/api/vuelos'), 'visitante', servicios());
    expect(respuesta.status).toBe(200);
    expect(await respuesta.json()).toEqual({ ...tabla, desactualizada: false, ejemplo: false });
  });

  it('avisa si la tabla está vencida', async () => {
    const vencida = servicios({ obtenerTabla: async () => ({ estado: 'vencido', valor: tabla }) });
    const respuesta = await atender(pedir('/api/vuelos'), 'visitante', vencida);
    expect(await respuesta.json()).toMatchObject({ desactualizada: true });
  });

  it.each([
    ['/api/vuelos', 'POST', 405],
    ['/api/otra', 'GET', 404],
    ['/api/vuelos/mad', 'GET', 404],
  ])('rechaza %s %s sin llegar a los servicios', async (ruta, metodo, estado) => {
    const s = servicios();
    expect((await atender(pedir(ruta, metodo), 'visitante', s)).status).toBe(estado);
    expect(s.limitador.permitir).not.toHaveBeenCalled();
    expect(s.obtenerTabla).not.toHaveBeenCalled();
  });

  it('limita las peticiones antes de tocar los servicios', async () => {
    const s = servicios({ limitador: limitador(false) });
    const respuesta = await atender(pedir('/api/vuelos'), 'visitante', s);
    expect(respuesta.status).toBe(429);
    expect(respuesta.headers.get('Retry-After')).toBe('60');
    expect(s.obtenerTabla).not.toHaveBeenCalled();
  });

  it('no revela detalles de un error inesperado', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const s = servicios({ obtenerTabla: () => Promise.reject(new Error('secreto')) });
    const respuesta = await atender(pedir('/api/vuelos'), 'visitante', s);
    expect(respuesta.status).toBe(503);
    expect(await respuesta.text()).not.toContain('secreto');
  });
});

describe('claveDeVisitante', () => {
  it.each([
    [null, 'sin-ip'],
    ['203.0.113.7', '203.0.113.7'],
    ['2001:db8:1:2:3:4:5:6', '2001:db8:1:2'],
    ['2001:db8:1:2::9', '2001:db8:1:2'],
    ['2001:db8::1', '2001:db8:0:0'],
  ])('%s se cuenta como %s', (ip, clave) => {
    expect(claveDeVisitante(ip)).toBe(clave);
  });
});

describe('LimitadorPorMinuto', () => {
  it('cuenta aparte a cada visitante y empieza de cero cada minuto', () => {
    let ahora = 0;
    const limitador = new LimitadorPorMinuto(2, () => ahora);
    expect(['a', 'a', 'a', 'b'].map((clave) => limitador.permitir(clave))).toEqual([
      true,
      true,
      false,
      true,
    ]);
    ahora = 60_000;
    expect(limitador.permitir('a')).toBe(true);
  });

  it('no crece sin límite si llegan miles de direcciones', () => {
    const limitador = new LimitadorPorMinuto(1, () => 0);
    for (let i = 0; i < 10_000; i += 1) limitador.permitir(`ip-${i}`);
    expect(limitador.permitir('nueva-1')).toBe(true);
    expect(limitador.permitir('nueva-2')).toBe(false);
  });
});

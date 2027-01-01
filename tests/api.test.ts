import { describe, expect, it, vi } from 'vitest';
import { atender } from '../src/http/api.ts';
import type { Servicios } from '../src/http/api.ts';
import { claveDeVisitante } from '../src/http/limitador.ts';
import { crearOferta } from './ofertas.ts';

const tabla = { consultadaEn: '2027-01-01T15:00:00.000Z', ofertas: [crearOferta()] };
const limitador = (success: boolean) => ({ limit: vi.fn(async () => ({ success })) });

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
    const respuesta = await atender(pedir('/api/vuelos'), servicios());
    expect(respuesta.status).toBe(200);
    expect(await respuesta.json()).toEqual({ ...tabla, desactualizada: false, ejemplo: false });
  });

  it('avisa si la tabla está vencida', async () => {
    const vencida = servicios({ obtenerTabla: async () => ({ estado: 'vencido', valor: tabla }) });
    const respuesta = await atender(pedir('/api/vuelos'), vencida);
    expect(await respuesta.json()).toMatchObject({ desactualizada: true });
  });

  it.each([
    ['/api/vuelos', 'POST', 405],
    ['/api/otra', 'GET', 404],
    ['/api/vuelos/mad', 'GET', 404],
  ])('rechaza %s %s sin llegar a los servicios', async (ruta, metodo, estado) => {
    const s = servicios();
    expect((await atender(pedir(ruta, metodo), s)).status).toBe(estado);
    expect(s.limitador.limit).not.toHaveBeenCalled();
    expect(s.obtenerTabla).not.toHaveBeenCalled();
  });

  it('limita las peticiones antes de tocar los servicios', async () => {
    const s = servicios({ limitador: limitador(false) });
    const respuesta = await atender(pedir('/api/vuelos'), s);
    expect(respuesta.status).toBe(429);
    expect(respuesta.headers.get('Retry-After')).toBe('60');
    expect(s.obtenerTabla).not.toHaveBeenCalled();
  });

  it('no revela detalles de un error inesperado', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const s = servicios({ obtenerTabla: () => Promise.reject(new Error('secreto')) });
    const respuesta = await atender(pedir('/api/vuelos'), s);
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

import { describe, expect, it, vi } from 'vitest';
import { leerConfiguracion } from '../src/configuracion.ts';
import { crearEstaticos } from '../src/http/estaticos.ts';
import { resolver } from '../src/http/servidor.ts';

const estaticos = crearEstaticos('public');
const pedir = (ruta: string, opciones?: RequestInit) =>
  new Request(`http://localhost${ruta}`, opciones);

describe('crearEstaticos', () => {
  it('sirve la página con sus cabeceras de seguridad', async () => {
    const respuesta = estaticos(pedir('/'));
    expect(respuesta.status).toBe(200);
    expect(respuesta.headers.get('Content-Security-Policy')).toContain("default-src 'none'");
    expect(await respuesta.text()).toContain('Vuelos baratos desde Barranquilla');
  });

  it.each(['/nada', '/../package.json', '/%2e%2e/package.json', '/..%2f.env', '/.env'])(
    'responde 404 a %s',
    async (ruta) => {
      const respuesta = estaticos(pedir(ruta));
      expect(respuesta.status).toBe(404);
      expect(await respuesta.text()).toContain('Esta página no existe');
    },
  );

  it('no reenvía un archivo que el navegador ya tiene', () => {
    const etag = estaticos(pedir('/estilos.css')).headers.get('ETag') ?? '';
    const respuesta = estaticos(pedir('/estilos.css', { headers: { 'If-None-Match': etag } }));
    expect(respuesta.status).toBe(304);
  });

  it('solo acepta lecturas', () => {
    expect(estaticos(pedir('/', { method: 'POST' })).status).toBe(405);
  });
});

describe('resolver', () => {
  const opciones = (permitido: boolean) => ({
    servicios: {
      esEjemplo: true,
      limitador: { permitir: () => true },
      obtenerTabla: vi.fn(async () => ({ estado: 'en-curso' as const })),
    },
    estaticos: vi.fn(estaticos),
    limitador: { permitir: () => permitido },
  });

  it('separa la API de la página', async () => {
    const o = opciones(true);
    expect((await resolver(pedir('/api/vuelos'), 'v', o)).status).toBe(503);
    expect((await resolver(pedir('/'), 'v', o)).status).toBe(200);
    expect(o.servicios.obtenerTabla).toHaveBeenCalledTimes(1);
  });

  it('frena a un visitante con demasiadas peticiones', async () => {
    const o = opciones(false);
    expect((await resolver(pedir('/'), 'v', o)).status).toBe(429);
    expect(o.estaticos).not.toHaveBeenCalled();
  });

  it('rechaza una petición mal formada', async () => {
    expect((await resolver(null, 'v', opciones(true))).status).toBe(400);
  });
});

describe('leerConfiguracion', () => {
  it('funciona sin variables, en modo de ejemplo', () => {
    expect(leerConfiguracion({})).toMatchObject({
      puerto: 8787,
      host: 'localhost',
      claveSerpApi: null,
      consultasActivas: true,
    });
  });

  it.each(['false', 'no', 'TRUE', ''])('CONSULTAS_ACTIVAS=%s detiene las consultas', (valor) => {
    expect(leerConfiguracion({ CONSULTAS_ACTIVAS: valor }).consultasActivas).toBe(false);
  });

  it.each(['abc', '0', '70000'])('rechaza el puerto %s', (PORT) => {
    expect(() => leerConfiguracion({ PORT })).toThrow('PORT');
  });
});

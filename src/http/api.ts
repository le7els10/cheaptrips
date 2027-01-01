import type { Resultado } from '../aplicacion/consultar-con-cache.ts';
import type { Tabla } from '../dominio/tipos.ts';
import type { Limitador } from './limitador.ts';

export interface Servicios {
  readonly esEjemplo: boolean;
  readonly limitador: Limitador;
  obtenerTabla(): Promise<Resultado<Tabla>>;
}

const RUTA_TABLA = '/api/vuelos';

function responder(cuerpo: unknown, status = 200, cabeceras: Record<string, string> = {}) {
  return Response.json(cuerpo, {
    status,
    headers: {
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      ...cabeceras,
    },
  });
}

const fallar = (codigo: string, status: number, cabeceras?: Record<string, string>) =>
  responder({ error: codigo }, status, cabeceras);

function responderTabla(resultado: Resultado<Tabla>, ejemplo: boolean): Response {
  switch (resultado.estado) {
    case 'vigente':
      return responder({ ...resultado.valor, desactualizada: false, ejemplo }, 200, {
        'Cache-Control': 'private, max-age=60',
      });
    case 'vencido':
      return responder({ ...resultado.valor, desactualizada: true, ejemplo });
    case 'en-curso':
      return fallar('en-curso', 503, { 'Retry-After': '4' });
    case 'no-disponible':
      return fallar('no-disponible', 503, { 'Retry-After': '1800' });
  }
}

export async function atender(
  peticion: Request,
  visitante: string,
  servicios: Servicios,
): Promise<Response> {
  const { pathname } = new URL(peticion.url);
  if (pathname !== RUTA_TABLA) return fallar('ruta-desconocida', 404);
  if (peticion.method !== 'GET') return fallar('metodo-no-permitido', 405, { Allow: 'GET' });

  try {
    if (!servicios.limitador.permitir(visitante)) {
      return fallar('demasiadas-peticiones', 429, { 'Retry-After': '60' });
    }

    return responderTabla(await servicios.obtenerTabla(), servicios.esEjemplo);
  } catch (error) {
    console.error('Error inesperado:', error instanceof Error ? error.message : error);
    return fallar('no-disponible', 503, { 'Retry-After': '60' });
  }
}

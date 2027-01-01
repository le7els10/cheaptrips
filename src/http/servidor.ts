import { createServer } from 'node:http';
import type { IncomingMessage, Server, ServerResponse } from 'node:http';
import { atender } from './api.ts';
import type { Servicios } from './api.ts';
import { claveDeVisitante } from './limitador.ts';
import type { Limitador } from './limitador.ts';

export interface Opciones {
  readonly servicios: Servicios;
  readonly estaticos: (peticion: Request) => Response;
  /** Se aplica a todas las rutas; la API tiene además su propio límite. */
  readonly limitador: Limitador;
}

/** Railway pone la IP del visitante en X-Real-IP. */
function visitanteDe(peticion: IncomingMessage): string {
  const ip = peticion.headers['x-real-ip'];
  return claveDeVisitante((typeof ip === 'string' && ip) || peticion.socket.remoteAddress || null);
}

/** El cuerpo nunca se lee: ninguna ruta lo usa. */
function convertir(peticion: IncomingMessage): Request | null {
  try {
    const etag = peticion.headers['if-none-match'];
    return new Request(new URL(peticion.url ?? '/', 'http://localhost'), {
      method: peticion.method ?? 'GET',
      headers: etag ? { 'If-None-Match': etag } : {},
    });
  } catch {
    return null;
  }
}

export async function resolver(
  peticion: Request | null,
  visitante: string,
  { servicios, estaticos, limitador }: Opciones,
): Promise<Response> {
  if (!limitador.permitir(visitante)) {
    return new Response(null, { status: 429, headers: { 'Retry-After': '60' } });
  }
  if (!peticion) return new Response(null, { status: 400 });
  return new URL(peticion.url).pathname.startsWith('/api/')
    ? atender(peticion, visitante, servicios)
    : estaticos(peticion);
}

async function enviar(respuesta: Response, destino: ServerResponse): Promise<void> {
  const cuerpo = Buffer.from(await respuesta.arrayBuffer());
  destino.writeHead(respuesta.status, Object.fromEntries(respuesta.headers));
  destino.end(destino.req.method === 'HEAD' ? undefined : cuerpo);
}

export function crearServidor(opciones: Opciones): Server {
  const servidor = createServer(
    { headersTimeout: 10_000, requestTimeout: 15_000, maxHeaderSize: 16_384 },
    (entrada, salida) => {
      resolver(convertir(entrada), visitanteDe(entrada), opciones)
        .then((respuesta) => enviar(respuesta, salida))
        .catch((error: unknown) => {
          console.error('Error al responder:', error instanceof Error ? error.message : error);
          if (!salida.headersSent) salida.writeHead(500);
          salida.end();
        });
    },
  );
  servidor.maxConnections = 500;
  return servidor;
}

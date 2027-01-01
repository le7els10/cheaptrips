import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { extname, join } from 'node:path';

const TIPOS: Readonly<Record<string, string>> = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
};

const SEGURIDAD = {
  'Content-Security-Policy':
    "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  'Strict-Transport-Security': 'max-age=31536000',
};

interface Archivo {
  readonly contenido: Uint8Array<ArrayBuffer>;
  readonly tipo: string;
  readonly etag: string;
}

/**
 * Carga la carpeta en memoria al arrancar. Una petición solo puede pedir uno de esos
 * archivos: su ruta nunca llega al disco.
 */
export function crearEstaticos(carpeta: string): (peticion: Request) => Response {
  const archivos = new Map<string, Archivo>();
  for (const nombre of readdirSync(carpeta)) {
    const tipo = TIPOS[extname(nombre)];
    if (!tipo) continue;
    const contenido = new Uint8Array(readFileSync(join(carpeta, nombre)));
    const etag = `"${createHash('sha256').update(contenido).digest('hex').slice(0, 32)}"`;
    archivos.set(nombre === 'index.html' ? '/' : `/${nombre}`, { contenido, tipo, etag });
  }

  return (peticion) => {
    if (peticion.method !== 'GET' && peticion.method !== 'HEAD') {
      return new Response(null, { status: 405, headers: { ...SEGURIDAD, Allow: 'GET, HEAD' } });
    }
    const pedido = archivos.get(new URL(peticion.url).pathname);
    const archivo = pedido ?? archivos.get('/404.html');
    if (!archivo) return new Response(null, { status: 404, headers: SEGURIDAD });

    const headers = {
      ...SEGURIDAD,
      'Content-Type': archivo.tipo,
      'Cache-Control': 'no-cache',
      ETag: archivo.etag,
    };
    if (pedido && peticion.headers.get('If-None-Match') === archivo.etag) {
      return new Response(null, { status: 304, headers });
    }
    return new Response(archivo.contenido, { status: pedido ? 200 : 404, headers });
  };
}

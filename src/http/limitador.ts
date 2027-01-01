/** Lo cumple el límite de peticiones de Cloudflare. Es aproximado: no protege el presupuesto. */
export interface Limitador {
  limit(opciones: { key: string }): Promise<{ success: boolean }>;
}

/** En IPv6 agrupa por red /64, porque un solo usuario suele disponer de todas sus direcciones. */
export function claveDeVisitante(ip: string | null): string {
  if (!ip) return 'sin-ip';
  if (!ip.includes(':')) return ip;
  const [inicio = '', fin] = ip.toLowerCase().split('::');
  const izquierda = inicio === '' ? [] : inicio.split(':');
  const derecha = fin ? fin.split(':') : [];
  const ceros = Array<string>(Math.max(0, 8 - izquierda.length - derecha.length)).fill('0');
  const grupos = fin === undefined ? izquierda : [...izquierda, ...ceros, ...derecha];
  return grupos.slice(0, 4).join(':');
}

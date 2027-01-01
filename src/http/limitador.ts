const VENTANA_MS = 60_000;
const MAXIMO_DE_CLAVES = 10_000;

export interface Limitador {
  permitir(clave: string): boolean;
}

/**
 * Cuenta peticiones por minuto en memoria. Guarda un número acotado de visitantes:
 * al llenarse, los nuevos comparten un solo contador para no agotar la memoria.
 */
export class LimitadorPorMinuto implements Limitador {
  readonly #maximo: number;
  readonly #reloj: () => number;
  readonly #cuentas = new Map<string, number>();
  #finDeVentana = 0;

  constructor(maximo: number, reloj: () => number = Date.now) {
    this.#maximo = maximo;
    this.#reloj = reloj;
  }

  permitir(clave: string): boolean {
    const ahora = this.#reloj();
    if (ahora >= this.#finDeVentana) {
      this.#cuentas.clear();
      this.#finDeVentana = ahora + VENTANA_MS;
    }
    const cabe = this.#cuentas.has(clave) || this.#cuentas.size < MAXIMO_DE_CLAVES;
    const efectiva = cabe ? clave : 'otros';
    const cuenta = (this.#cuentas.get(efectiva) ?? 0) + 1;
    this.#cuentas.set(efectiva, cuenta);
    return cuenta <= this.#maximo;
  }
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

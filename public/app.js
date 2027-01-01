import {
  enlaceSeguro,
  formatearFechas,
  formatearMomento,
  formatearPrecio,
  formatearTrayecto,
} from './formato.js';

const INTENTOS = 30;
const ESPERA_MS = 4000;
const TIEMPO_MAXIMO_MS = 110_000;

const MENSAJES = {
  'demasiadas-peticiones': 'Hay demasiadas peticiones desde tu red. Espera un minuto.',
  'en-curso': 'La consulta está tardando. Inténtalo de nuevo en un momento.',
};

const buscar = (nombre) => document.querySelector(`[data-${nombre}]`);
const resultados = buscar('resultados');
const estado = buscar('estado');
const reintentar = buscar('reintentar');
const tabla = buscar('tabla');
const cuerpo = buscar('ofertas');
const plantilla = buscar('plantilla');

const esperar = (ms) => new Promise((resolver) => setTimeout(resolver, ms));

/** Si otra visita ya está consultando, espera su resultado en lugar de pedir otro. */
async function pedir(ruta) {
  for (let intento = 1; ; intento += 1) {
    const respuesta = await fetch(ruta, { signal: AbortSignal.timeout(TIEMPO_MAXIMO_MS) });
    if (respuesta.ok) return respuesta.json();
    const codigo = (await respuesta.json().catch(() => null))?.error ?? 'desconocido';
    if (codigo !== 'en-curso' || intento >= INTENTOS) throw new Error(codigo);
    await esperar(ESPERA_MS);
  }
}

function crearFila(oferta, indice) {
  const fila = plantilla.content.cloneNode(true).firstElementChild;
  const campo = (nombre) => fila.querySelector(`[data-campo="${nombre}"]`);

  campo('puesto').textContent = indice + 1;
  campo('ciudad').textContent = oferta.ciudad;
  campo('pais').textContent = oferta.pais === oferta.ciudad ? '' : oferta.pais;
  campo('aerolinea').textContent = oferta.aerolinea.nombre;
  campo('fechas').textContent = formatearFechas(oferta.salida, oferta.regreso);
  campo('ida').textContent = formatearTrayecto('Ida', oferta.ida);
  campo('vuelta').textContent = oferta.vuelta
    ? formatearTrayecto('Regreso', oferta.vuelta)
    : 'Regreso: sin confirmar';

  const enlace = campo('enlace');
  const destino = enlaceSeguro(oferta.enlace.url);
  const precio = formatearPrecio(oferta.precioUsd);
  enlace.textContent = precio;
  if (destino) {
    enlace.href = destino;
    enlace.setAttribute(
      'aria-label',
      `${precio} a ${oferta.ciudad}, ver en ${oferta.enlace.sitio}`,
    );
  }
  return fila;
}

async function cargarTabla() {
  resultados.setAttribute('aria-busy', 'true');
  reintentar.hidden = true;
  estado.textContent = 'Buscando vuelos… Puede tardar hasta un minuto.';

  try {
    const datos = await pedir('/api/vuelos');
    buscar('ejemplo').hidden = !datos.ejemplo;
    buscar('desactualizada').hidden = !datos.desactualizada;
    cuerpo.replaceChildren(...datos.ofertas.map(crearFila));
    tabla.hidden = datos.ofertas.length === 0;
    const momento = `Precios consultados el ${formatearMomento(datos.consultadaEn)}.`;
    estado.textContent =
      datos.ofertas.length === 0
        ? `No encontramos vuelos por menos de 600 USD. ${momento}`
        : momento;
  } catch (error) {
    estado.textContent =
      MENSAJES[error.message] ?? 'No pudimos cargar los vuelos. Inténtalo más tarde.';
    reintentar.hidden = false;
  } finally {
    resultados.setAttribute('aria-busy', 'false');
  }
}

reintentar.addEventListener('click', cargarTabla);
cargarTabla();

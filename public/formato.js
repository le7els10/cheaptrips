const PRECIO = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 0 });
const DIA = new Intl.DateTimeFormat('es-CO', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const DIA_Y_ANIO = new Intl.DateTimeFormat('es-CO', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});
const MOMENTO = new Intl.DateTimeFormat('es-CO', {
  day: 'numeric',
  month: 'long',
  hour: 'numeric',
  minute: '2-digit',
  timeZone: 'America/Bogota',
});

/** Redondea hacia arriba para no mostrar un precio menor que el real. */
export const formatearPrecio = (usd) => `${PRECIO.format(Math.ceil(usd))} USD`;

export const formatearFechas = (salida, regreso) =>
  `${DIA.format(new Date(salida))} al ${DIA_Y_ANIO.format(new Date(regreso))}`;

export const formatearMomento = (iso) => `${MOMENTO.format(new Date(iso))}, hora de Colombia`;

export function formatearDuracion(minutos) {
  if (minutos === null) return 'duración sin dato';
  const horas = Math.floor(minutos / 60);
  const resto = minutos % 60;
  return [horas > 0 && `${horas} h`, resto > 0 && `${resto} min`].filter(Boolean).join(' ');
}

export function formatearEscalas(escalas) {
  if (escalas === null) return 'escalas sin dato';
  if (escalas === 0) return 'directo';
  return escalas === 1 ? '1 escala' : `${escalas} escalas`;
}

export const formatearTrayecto = (nombre, { escalas, minutos }) =>
  `${nombre}: ${formatearEscalas(escalas)}, ${formatearDuracion(minutos)}`;

export function enlaceSeguro(enlace) {
  return URL.canParse(enlace) && new URL(enlace).protocol === 'https:' ? enlace : null;
}

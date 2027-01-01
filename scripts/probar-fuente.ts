/**
 * Gasta UNA consulta real de SerpApi y compara la cobertura con precios de referencia.
 * Uso: npm run probar-fuente
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { hoyEnColombia } from '../src/dominio/fechas.ts';
import { ErrorDeFuente } from '../src/dominio/puertos.ts';
import { seleccionarOfertas } from '../src/dominio/reglas.ts';
import { parametrosDeOfertas, pedirASerpApi } from '../src/infraestructura/serpapi/cliente.ts';
import { convertirRespuesta } from '../src/infraestructura/serpapi/convertir.ts';

const REFERENCIA = [
  { ciudad: 'Panamá', aeropuertos: ['BLB', 'PTY'], precio: 167 },
  { ciudad: 'Aruba', aeropuertos: ['AUA'], precio: 192 },
  { ciudad: 'Orlando', aeropuertos: ['MCO', 'SFB'], precio: 335 },
  { ciudad: 'Caracas', aeropuertos: ['CCS'], precio: 338 },
  { ciudad: 'Lima', aeropuertos: ['LIM'], precio: 353 },
  { ciudad: 'Miami', aeropuertos: ['MIA', 'FLL'], precio: 363 },
  { ciudad: 'Quito', aeropuertos: ['UIO'], precio: 392 },
  { ciudad: 'Punta Cana', aeropuertos: ['PUJ'], precio: 399 },
  { ciudad: 'Santiago', aeropuertos: ['SCL'], precio: 450 },
  { ciudad: 'Nueva York', aeropuertos: ['JFK', 'EWR', 'LGA'], precio: 456 },
];

function mediana(valores: readonly number[]): number | null {
  const orden = [...valores].sort((a, b) => a - b);
  const medio = Math.floor(orden.length / 2);
  const alto = orden[medio];
  if (alto === undefined) return null;
  return orden.length % 2 === 1 ? alto : (alto + (orden[medio - 1] ?? alto)) / 2;
}

async function principal(): Promise<void> {
  const clave = process.env.SERPAPI_API_KEY?.trim();
  if (!clave) throw new ErrorDeFuente('Falta SERPAPI_API_KEY en el archivo .env.');

  const hoy = hoyEnColombia(new Date());
  const respuesta = await pedirASerpApi(parametrosDeOfertas(hoy), clave);
  await mkdir('tmp', { recursive: true });
  await writeFile('tmp/serpapi-ofertas.json', JSON.stringify(respuesta, null, 2));

  const { ofertas, descartadas } = convertirRespuesta(respuesta);
  const validas = seleccionarOfertas(ofertas, hoy);

  console.log(`Recibidas: ${ofertas.length + descartadas}. Con datos inválidos: ${descartadas}.`);
  console.log(`Ciudades que cumplen las reglas: ${validas.length}.\n`);
  console.table(
    validas.map(({ ciudad, aeropuerto, precioUsd, aerolinea, salida, regreso, ida }) => ({
      ciudad,
      aeropuerto,
      precioUsd,
      aerolinea: aerolinea.nombre,
      salida,
      regreso,
      escalas: ida.escalas,
      minutos: ida.minutos,
    })),
  );

  const comparacion = REFERENCIA.map(({ ciudad, aeropuertos, precio }) => {
    const oferta = validas.find(({ aeropuerto }) => aeropuertos.includes(aeropuerto));
    return { ciudad, referencia: precio, serpapi: oferta?.precioUsd ?? null };
  });
  console.table(comparacion);

  const comunes = comparacion.filter((fila) => fila.serpapi !== null);
  const precioReferencia = mediana(comunes.map((fila) => fila.referencia));
  const precioSerpApi = mediana(comunes.flatMap((fila) => fila.serpapi ?? []));
  const exceso =
    precioReferencia !== null && precioSerpApi !== null
      ? (precioSerpApi / precioReferencia - 1) * 100
      : null;
  const conWingo = ofertas.filter((oferta) => oferta.aerolinea.codigo === 'P5');

  console.log(`Ciudades de la referencia: ${comunes.length} de 10 (mínimo 7).`);
  console.log(`Ofertas de Wingo: ${conWingo.length} (mínimo 1).`);
  console.log(
    `Precio mediano frente a la referencia: ${exceso === null ? 'sin dato' : `${exceso.toFixed(1)} %`} (máximo 15 %).`,
  );
}

principal().catch((error: unknown) => {
  console.error(error instanceof ErrorDeFuente ? error.message : error);
  process.exitCode = 1;
});

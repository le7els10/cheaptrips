import { describe, expect, it, vi } from 'vitest';
import { FuenteSerpApi, parametrosDeOfertas } from '../src/infraestructura/serpapi/cliente.ts';
import { convertirOferta, convertirRespuesta } from '../src/infraestructura/serpapi/convertir.ts';
import { crearOferta, HOY } from './ofertas.ts';

const CLAVE = 'clave-de-prueba';
const cruda = {
  name: 'Ciudad de Panamá',
  country: 'Panamá',
  price: 170,
  outbound_date: '2027-09-17',
  return_date: '2027-09-24',
  arrival_airport_code: 'BLB',
  flight_link: 'https://www.google.com/travel/flights?tfs=abc',
  flight_duration: 80,
  stops: 0,
  airline: 'Wingo',
  airline_code: 'P5',
};
const responder = (cuerpo: unknown, estado = 200) =>
  vi.fn<typeof fetch>(async () => new Response(JSON.stringify(cuerpo), { status: estado }));

describe('convertirOferta', () => {
  it('convierte una oferta completa', () => {
    expect(convertirOferta(cruda)).toMatchObject({
      id: 'p5-blb-2027-09-17-2027-09-24',
      ciudad: 'Panamá',
      precioUsd: 170,
      enlace: {
        url: 'https://booking.wingo.com/es/search/BAQ/BLB/2027-09-17/2027-09-24/1/0/0/0/USD/0/0',
        sitio: 'Wingo',
      },
      aerolinea: { codigo: 'P5', nombre: 'Wingo' },
      ida: { escalas: 0, minutos: 80 },
      vuelta: null,
    });
  });

  it.each([
    ['sin precio', { price: undefined }],
    ['precio como texto', { price: '170' }],
    ['precio negativo', { price: -1 }],
    ['fecha imposible', { outbound_date: '2027-02-30' }],
    ['sin país', { country: undefined }],
    ['aeropuerto inválido', { arrival_airport_code: 'panama' }],
    ['aerolínea ausente', { airline: undefined, airline_code: undefined }],
    ['código de aerolínea inválido', { airline_code: 'varias' }],
    ['enlace inseguro', { flight_link: 'javascript:alert(1)' }],
    ['enlace a otro sitio', { flight_link: 'https://google.com.example.com/' }],
  ])('descarta una oferta con %s', (_caso, cambio) => {
    expect(convertirOferta({ ...cruda, ...cambio })).toBeNull();
  });

  it('deja como sin dato lo opcional que falta', () => {
    const oferta = convertirOferta({
      ...cruda,
      stops: undefined,
      flight_duration: undefined,
    });
    expect(oferta).toMatchObject({ ida: { escalas: null, minutos: null } });
  });
});

describe('convertirRespuesta', () => {
  it('conserva las ofertas válidas y cuenta las descartadas', () => {
    const { ofertas, descartadas } = convertirRespuesta({ deals: [cruda, null, { price: 1 }] });
    expect(ofertas).toHaveLength(1);
    expect(descartadas).toBe(2);
  });

  it.each([null, [], {}, { deals: 'no' }, { error: 'fallo' }])('rechaza %j', (respuesta) => {
    expect(() => convertirRespuesta(respuesta)).toThrow('sin lista de ofertas');
  });
});

describe('FuenteSerpApi', () => {
  it('consulta una sola vez con las reglas acordadas', async () => {
    const pedir = responder({ deals: [cruda] });
    expect(await new FuenteSerpApi(CLAVE, pedir).buscarOfertas(HOY)).toHaveLength(1);
    expect(pedir).toHaveBeenCalledTimes(1);
    expect(parametrosDeOfertas(HOY)).toMatchObject({
      departure_id: 'BAQ',
      outbound_date: '2027-01-01,2027-11-01',
      trip_length: '4,10',
      currency: 'USD',
    });
  });

  it.each([
    ['la red falla', () => Promise.reject(new Error(`fallo en ?api_key=${CLAVE}`))],
    ['el estado es 401', responder({ error: CLAVE }, 401)],
    ['el cuerpo no es JSON', async () => new Response('<html>')],
  ])('no reintenta ni revela la clave si %s', async (_caso, respuesta) => {
    const pedir = vi.fn<typeof fetch>(respuesta);
    const error = await new FuenteSerpApi(CLAVE, pedir).buscarOfertas(HOY).catch((e: unknown) => e);
    expect(error).toMatchObject({ name: 'ErrorDeFuente' });
    expect(String(error)).not.toContain(CLAVE);
    expect((error as Error).cause).toBeUndefined();
    expect(pedir).toHaveBeenCalledTimes(1);
  });

  it('avisa si se agota el tiempo', async () => {
    const pedir = () => Promise.reject(new DOMException('tiempo', 'TimeoutError'));
    await expect(new FuenteSerpApi(CLAVE, pedir).buscarOfertas(HOY)).rejects.toThrow(
      'tardó demasiado',
    );
  });

  it('exige una clave', () => {
    expect(() => new FuenteSerpApi(' ')).toThrow('Falta la clave');
  });
});

describe('FuenteSerpApi.buscarItinerario', () => {
  const opcion = (
    price: number,
    total_duration: number,
    vuelos: string[],
    departure_token?: string,
  ) => ({
    price,
    total_duration,
    flights: vuelos.map((flight_number) => ({ flight_number })),
    ...(departure_token && { departure_token }),
  });
  const enOrden = (...cuerpos: unknown[]) => {
    const pedir = vi.fn<typeof fetch>();
    for (const cuerpo of cuerpos) pedir.mockResolvedValueOnce(Response.json(cuerpo));
    return pedir;
  };
  const buscar = (pedir: typeof fetch) => new FuenteSerpApi(CLAVE, pedir).buscarItinerario(oferta);
  const oferta = crearOferta({
    precioUsd: 353,
    aerolinea: { codigo: 'JA', nombre: 'JetSMART' },
    ida: { escalas: 1, minutos: 800 },
  });
  const SIN_RESULTADOS = { error: "Google Flights hasn't returned any results for this query." };

  it('elige la ida de la tabla y el regreso más barato, filtrando por aerolínea', async () => {
    const pedir = enOrden(
      {
        best_flights: [opcion(353, 635, ['JA 1'], 'otra')],
        other_flights: [null, { price: 1 }, opcion(353, 800, ['JA 1', 'JA 2'], 'misma')],
      },
      { other_flights: [opcion(400, 300, ['JA 3']), opcion(353, 492, ['JA 4', 'JA 5'])] },
    );
    expect(await buscar(pedir)).toEqual({
      disponible: true,
      precioDeOferta: 353,
      precioUsd: 353,
      ida: { escalas: 1, minutos: 800 },
      vuelta: { escalas: 1, minutos: 492 },
    });
    const urls = pedir.mock.calls.map(([url]) => String(url));
    expect(urls).toHaveLength(2);
    expect(urls.every((url) => url.includes('include_airlines=JA'))).toBe(true);
    expect(urls[1]).toContain('departure_token=misma');
  });

  it('ignora opciones que combinan aerolíneas, aunque sean más baratas', async () => {
    const pedir = enOrden(
      {
        best_flights: [
          opcion(300, 400, ['JA 1', 'AV 2'], 'mezcla'),
          opcion(380, 500, ['JA 1'], 'ja'),
        ],
      },
      { best_flights: [opcion(310, 300, ['LA 9']), opcion(380, 300, ['JA 3'])] },
    );
    expect(await buscar(pedir)).toMatchObject({ disponible: true, precioUsd: 380 });
    expect(String(pedir.mock.calls[1]?.[0])).toContain('departure_token=ja');
  });

  it('no gasta la segunda consulta si no hay ida', async () => {
    const pedir = enOrden(SIN_RESULTADOS);
    expect(await buscar(pedir)).toEqual({ disponible: false });
    expect(pedir).toHaveBeenCalledTimes(1);
  });

  it('indica que no está disponible si el regreso es con otra aerolínea', async () => {
    const pedir = enOrden(
      { best_flights: [opcion(353, 800, ['JA 1'], 'ja')] },
      { best_flights: [opcion(353, 300, ['AV 1'])] },
    );
    expect(await buscar(pedir)).toEqual({ disponible: false });
  });

  it('no confunde un error del servicio con falta de vuelos', async () => {
    await expect(buscar(enOrden({ error: 'Your searches have run out.' }))).rejects.toThrow(
      'sin itinerarios',
    );
  });
});

import { describe, expect, it } from 'vitest';
import { armarTabla, cumpleReglas, nombreDeCiudad } from '../src/dominio/reglas.ts';
import { crearOferta, HOY } from './ofertas.ts';

describe('cumpleReglas', () => {
  it.each([
    [599, true],
    [599.99, true],
    [600, false],
    [0, false],
  ])('precio de %s USD: %s', (precioUsd, esperado) => {
    expect(cumpleReglas(crearOferta({ precioUsd }), HOY)).toBe(esperado);
  });

  it.each([
    ['2027-04-07', 3, false],
    ['2027-04-08', 4, true],
    ['2027-04-14', 10, true],
    ['2027-04-15', 11, false],
  ])('regreso el %s (%i días): %s', (regreso, _dias, esperado) => {
    expect(cumpleReglas(crearOferta({ regreso }), HOY)).toBe(esperado);
  });

  it.each([
    ['2026-12-31', '2027-01-06', false],
    ['2027-01-01', '2027-01-07', true],
    ['2027-11-01', '2027-11-07', true],
    ['2027-11-02', '2027-11-08', false],
  ])('salida el %s', (salida, regreso, esperado) => {
    expect(cumpleReglas(crearOferta({ salida, regreso }), HOY)).toBe(esperado);
  });

  it('excluye los destinos de Colombia', () => {
    expect(cumpleReglas(crearOferta({ pais: 'Colombia' }), HOY)).toBe(false);
  });
});

describe('armarTabla', () => {
  it('agrupa los aeropuertos de una misma ciudad y deja el más barato', () => {
    const oferta = (aeropuerto: string, pais: string, precioUsd: number) =>
      crearOferta({ aeropuerto, pais, precioUsd, ciudad: nombreDeCiudad(aeropuerto, aeropuerto) });
    const tabla = armarTabla(
      [
        oferta('PTY', 'Panamá', 300),
        oferta('BLB', 'Panamá', 167),
        oferta('FLL', 'Estados Unidos', 350),
        oferta('MIA', 'Estados Unidos', 363),
      ],
      HOY,
    );
    expect(tabla.map(({ aeropuerto }) => aeropuerto)).toEqual(['BLB', 'FLL']);
  });

  it('no mezcla ciudades con el mismo nombre en países distintos', () => {
    const tabla = armarTabla(
      [
        crearOferta({ ciudad: 'Santiago', pais: 'Chile' }),
        crearOferta({ ciudad: 'Santiago', pais: 'República Dominicana' }),
      ],
      HOY,
    );
    expect(tabla).toHaveLength(2);
  });

  it('ordena por precio y desempata por la ida más corta', () => {
    const tabla = armarTabla(
      [
        crearOferta({ ciudad: 'Sin dato', ida: { escalas: null, minutos: null } }),
        crearOferta({ ciudad: 'Larga', ida: { escalas: 1, minutos: 500 } }),
        crearOferta({ ciudad: 'Corta', ida: { escalas: 0, minutos: 90 } }),
        crearOferta({ ciudad: 'Barata', precioUsd: 100 }),
      ],
      HOY,
    );
    expect(tabla.map(({ ciudad }) => ciudad)).toEqual(['Barata', 'Corta', 'Larga', 'Sin dato']);
  });

  it('muestra como máximo 10 ciudades', () => {
    const ofertas = Array.from({ length: 12 }, (_, i) => crearOferta({ ciudad: `Ciudad ${i}` }));
    expect(armarTabla(ofertas, HOY)).toHaveLength(10);
  });

  it('acepta una lista vacía', () => {
    expect(armarTabla([], HOY)).toEqual([]);
  });
});

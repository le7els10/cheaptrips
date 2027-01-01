import { describe, expect, it } from 'vitest';
import * as formato from '../public/formato.js';

describe('formato', () => {
  it.each([
    [800, '13 h 20 min'],
    [60, '1 h'],
    [45, '45 min'],
    [null, 'duración sin dato'],
  ])('%s minutos: %s', (minutos, texto) => {
    expect(formato.formatearDuracion(minutos)).toBe(texto);
  });

  it.each([
    [0, 'directo'],
    [1, '1 escala'],
    [2, '2 escalas'],
    [null, 'escalas sin dato'],
  ])('%s escalas: %s', (escalas, texto) => {
    expect(formato.formatearEscalas(escalas)).toBe(texto);
  });

  it('no muestra un precio menor que el real', () => {
    expect(formato.formatearPrecio(177.2)).toBe('178 USD');
  });

  it('no corre las fechas por la zona horaria', () => {
    const texto = formato.formatearFechas('2027-09-17', '2027-09-24');
    expect(texto).toMatch(/^17 .*24 .*2027$/);
  });

  it('muestra la hora de Colombia', () => {
    expect(formato.formatearMomento('2027-01-02T02:05:00Z')).toMatch(/^1 de enero.*9:05/);
  });

  it('rechaza enlaces que no son https', () => {
    expect(formato.enlaceSeguro('javascript:alert(1)')).toBeNull();
    expect(formato.enlaceSeguro('https://www.google.com/')).toBe('https://www.google.com/');
  });
});

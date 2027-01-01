import { describe, expect, it } from 'vitest';
import { diasEntre, esFecha, hoyEnColombia, sumarMeses } from '../src/dominio/fechas.ts';

describe('fechas', () => {
  it.each(['2027-02-29', '2027-13-01', '27-01-01', '', null, 20270101])('rechaza %s', (valor) => {
    expect(esFecha(valor)).toBe(false);
  });

  it('acepta un 29 de febrero bisiesto', () => {
    expect(esFecha('2028-02-29')).toBe(true);
  });

  it('usa el día de Colombia, no el de UTC', () => {
    expect(hoyEnColombia(new Date('2027-01-02T04:59:00Z'))).toBe('2027-01-01');
    expect(hoyEnColombia(new Date('2027-01-02T05:00:00Z'))).toBe('2027-01-02');
  });

  it('suma meses sin saltarse los meses cortos', () => {
    expect(sumarMeses('2027-01-01', 10)).toBe('2027-11-01');
    expect(sumarMeses('2027-04-30', 10)).toBe('2028-02-29');
  });

  it('cuenta los días entre dos fechas', () => {
    expect(diasEntre('2027-02-27', '2027-03-06')).toBe(7);
  });
});

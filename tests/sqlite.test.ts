import { describe, expect, it, vi } from 'vitest';
import { AlmacenSqlite } from '../src/infraestructura/sqlite/almacen.ts';
import { abrirBase } from '../src/infraestructura/sqlite/base.ts';
import { BloqueoSqlite } from '../src/infraestructura/sqlite/bloqueo.ts';
import { ConsumoSqlite } from '../src/infraestructura/sqlite/consumo.ts';
import { crearOferta, HOY, ITINERARIO } from './ofertas.ts';

describe('ConsumoSqlite', () => {
  it('permite 24 consultas de itinerarios al día y cuenta aparte la tabla', async () => {
    const consumo = new ConsumoSqlite(abrirBase(':memory:'));
    for (let i = 0; i < 12; i += 1) expect(await consumo.reservar('itinerario', 2, HOY)).toBe(true);
    expect(await consumo.reservar('itinerario', 2, HOY)).toBe(false);
    expect(await consumo.reservar('tabla', 1, HOY)).toBe(true);
    expect(await consumo.reservar('itinerario', 2, '2027-01-02')).toBe(true);
  });

  it('respeta el límite mensual y empieza de cero el mes siguiente', async () => {
    const consumo = new ConsumoSqlite(abrirBase(':memory:'));
    let aceptadas = 0;
    for (let dia = 1; dia <= 31; dia += 1) {
      for (let i = 0; i < 4; i += 1) {
        const fecha = `2027-01-${String(dia).padStart(2, '0')}`;
        if (await consumo.reservar('tabla', 1, fecha)) aceptadas += 1;
      }
    }
    expect(aceptadas).toBe(65);
    expect(await consumo.reservar('tabla', 1, '2027-02-01')).toBe(true);
  });
});

describe('BloqueoSqlite', () => {
  it('lo entrega a una sola visita hasta que vence', async () => {
    const bloqueo = new BloqueoSqlite(abrirBase(':memory:'));
    expect(await bloqueo.tomar('tabla', 0, 60)).toBe(true);
    expect(await bloqueo.tomar('tabla', 59, 119)).toBe(false);
    expect(await bloqueo.tomar('tabla', 60, 120)).toBe(true);
    await bloqueo.liberar('tabla', 70);
    expect(await bloqueo.tomar('tabla', 69, 129)).toBe(false);
    expect(await bloqueo.tomar('tabla', 70, 130)).toBe(true);
  });
});

describe('AlmacenSqlite', () => {
  const tabla = { consultadaEn: '2027-01-01T15:00:00.000Z', ofertas: [crearOferta()] };

  it('guarda y recupera la tabla', async () => {
    const almacen = new AlmacenSqlite(abrirBase(':memory:'));
    expect(await almacen.leerTabla()).toBeNull();
    await almacen.guardarTabla(tabla, 10);
    expect(await almacen.leerTabla()).toEqual({ valor: tabla, venceEn: 10 });
  });

  it('lee juntos los itinerarios vigentes que se piden', async () => {
    const almacen = new AlmacenSqlite(abrirBase(':memory:'));
    await almacen.guardarItinerario('a', ITINERARIO, 20);
    await almacen.guardarItinerario('b', { disponible: false }, 20);
    await almacen.guardarItinerario('vencido', ITINERARIO, 10);
    await almacen.guardarItinerario('no-pedido', ITINERARIO, 20);
    const leidos = await almacen.leerItinerarios(['a', 'b', 'vencido', 'inexistente'], 10);
    expect([...leidos]).toEqual([
      ['a', ITINERARIO],
      ['b', { disponible: false }],
    ]);
  });

  it('al guardar la tabla borra itinerarios vencidos, pero nunca la tabla', async () => {
    const db = abrirBase(':memory:');
    const almacen = new AlmacenSqlite(db);
    const consultada = Date.parse(tabla.consultadaEn);
    await almacen.guardarItinerario('vencido', ITINERARIO, consultada - 1);
    await almacen.guardarItinerario('vigente', ITINERARIO, consultada + 1);
    await almacen.guardarTabla(tabla, 10);
    const claves = db.prepare('SELECT clave FROM cache ORDER BY clave').all();
    expect(claves.map(({ clave }) => clave)).toEqual(['itinerario:vigente', 'tabla']);
  });

  it.each(['no es json', '{}', '{"consultadaEn":"2027-01-01","ofertas":[{}]}'])(
    'ignora contenido dañado: %s',
    async (contenido) => {
      vi.spyOn(console, 'warn').mockImplementation(() => {});
      const db = abrirBase(':memory:');
      db.prepare('INSERT INTO cache VALUES (?, ?, ?)').run('tabla', contenido, 10);
      expect(await new AlmacenSqlite(db).leerTabla()).toBeNull();
    },
  );
});

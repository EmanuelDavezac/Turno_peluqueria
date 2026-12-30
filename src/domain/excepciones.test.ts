import { describe, expect, it } from 'vitest';
import { agruparExcepciones, fechasEnRango } from './excepciones';
import type { Excepcion } from './types';

const ex = (fecha: string, motivo = 'Vacaciones'): Excepcion => ({ id: fecha, fecha, modalidad: 'cerrado', franjas: [], motivo });

describe('fechasEnRango', () => {
  it('incluye los dos extremos y cruza de mes y de año', () => {
    expect(fechasEnRango('2026-12-30', '2027-01-02')).toEqual(['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02']);
    expect(fechasEnRango('2027-01-07', '2027-01-07')).toEqual(['2027-01-07']);
  });

  it('rechaza rangos al revés o de más de un año', () => {
    expect(fechasEnRango('2027-01-08', '2027-01-07')).toEqual([]);
    expect(fechasEnRango('2027-01-01', '2029-01-01')).toEqual([]);
  });
});

describe('agruparExcepciones', () => {
  it('junta solo días seguidos con la misma configuración', () => {
    const grupos = agruparExcepciones([ex('2027-01-01'), ex('2027-01-02'), ex('2027-01-03', 'Feriado'), ex('2027-01-05', 'Feriado')]);
    expect(grupos.map((g) => [g.desde, g.hasta])).toEqual([
      ['2027-01-01', '2027-01-02'],
      ['2027-01-03', '2027-01-03'],
      ['2027-01-05', '2027-01-05'],
    ]);
  });
});

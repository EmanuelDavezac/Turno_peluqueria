import { describe, expect, it } from 'vitest';
import { turnosFueraDeHorario, turnosQueQuedanAfuera, type Horarios } from './impacto';
import type { Modalidad, Turno } from './types';

// 2027-01-04 es lunes.
const horarios = (modalidad: Modalidad, desde = '09:00'): Horarios => ({
  semana: [{ dia: 1, modalidad, franjas: [{ desde, hasta: '13:00' }] }],
  excepciones: [],
});
const turno = (hora: string, extra: Partial<Turno> = {}): Turno => ({
  id: hora, fecha: '2027-01-04', hora, profesionalId: 'p', servicioId: 's', clienteId: 'c',
  estado: 'reservado', origen: 'online', duracionMin: 30, ...extra,
});
const ids = (t: Turno[]) => t.map((x) => x.id);

describe('turnos fuera de horario', () => {
  const turnos = [turno('12:45'), turno('09:00'), turno('11:00'), turno('10:00', { estado: 'cancelado' })];

  it('detecta los que no entran completos en la franja', () => {
    expect(ids(turnosFueraDeHorario(turnos, horarios('turnos'), '2027-01-01'))).toEqual(['12:45']);
  });

  it('en un día cerrado o por llegada quedan afuera todos los vivos, ordenados', () => {
    expect(ids(turnosFueraDeHorario(turnos, horarios('llegada'), '2027-01-01'))).toEqual(['09:00', '11:00', '12:45']);
  });

  it('ignora fechas pasadas', () => {
    expect(turnosFueraDeHorario(turnos, horarios('cerrado'), '2027-01-05')).toEqual([]);
  });

  it('al achicar el horario avisa solo por los que quedan afuera con el cambio', () => {
    const r = turnosQueQuedanAfuera(turnos, horarios('turnos'), horarios('turnos', '10:00'), '2027-01-01');
    expect(ids(r)).toEqual(['09:00']);
  });
});

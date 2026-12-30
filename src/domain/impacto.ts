import { entraEnFranja, PASO_MIN } from '@/domain/disponibilidad';
import { getDia } from '@/domain/getDia';
import { permiteTurnos } from '@/domain/modalidad';
import type { ConfigDia, DiaResuelto, Excepcion, Turno } from '@/domain/types';
import { toMin } from '@/lib/horas';

export type Horarios = { semana: ConfigDia[]; excepciones: Excepcion[] };

/** ¿El turno entra en lo que atiende el local ese día? (modalidad con turnos y dentro de una franja). */
export const cabeEnElDia = (t: Turno, dia: DiaResuelto): boolean =>
  permiteTurnos(dia.modalidad) && entraEnFranja(dia, toMin(t.hora), t.duracionMin ?? PASO_MIN);

const vivo = (t: Turno) => t.estado === 'reservado' || t.estado === 'llego';

/** Turnos vivos (hoy en adelante) que no entran en los horarios actuales. */
export function turnosFueraDeHorario<T extends Turno>(turnos: T[], h: Horarios, hoy: string): T[] {
  return turnos
    .filter((t) => vivo(t) && t.fecha >= hoy && !cabeEnElDia(t, getDia(t.fecha, h.semana, h.excepciones)))
    .sort((a, b) => `${a.fecha}${a.hora}`.localeCompare(`${b.fecha}${b.hora}`));
}

/** Regla 8: los que hoy entran y con el cambio quedarían afuera. */
export function turnosQueQuedanAfuera<T extends Turno>(turnos: T[], antes: Horarios, despues: Horarios, hoy: string): T[] {
  const yaAfuera = new Set(turnosFueraDeHorario(turnos, antes, hoy).map((t) => t.id));
  return turnosFueraDeHorario(turnos, despues, hoy).filter((t) => !yaAfuera.has(t.id));
}

import { sumarDias } from '@/lib/horas';
import type { Excepcion } from './types';

/** Tope de un rango: un año. Evita cargar miles de fechas por un año mal tipeado. */
export const MAX_DIAS_RANGO = 366;

/** Fechas ISO de `desde` a `hasta`, ambas incluidas. Vacío si el rango es inválido o supera el tope. */
export function fechasEnRango(desde: string, hasta: string): string[] {
  if (!desde || hasta < desde || hasta >= sumarDias(desde, MAX_DIAS_RANGO)) return [];
  const fechas = [desde];
  while (fechas[fechas.length - 1] < hasta) fechas.push(sumarDias(fechas[fechas.length - 1], 1));
  return fechas;
}

export type GrupoExcepciones = Omit<Excepcion, 'id' | 'fecha'> & { desde: string; hasta: string };

/** Junta días seguidos con la misma configuración (ej: vacaciones). Espera la lista ordenada por fecha. */
export function agruparExcepciones(excepciones: Excepcion[]): GrupoExcepciones[] {
  const grupos: GrupoExcepciones[] = [];
  for (const { fecha, modalidad, franjas, motivo } of excepciones) {
    const g = grupos[grupos.length - 1];
    const sigue =
      g &&
      sumarDias(g.hasta, 1) === fecha &&
      g.modalidad === modalidad &&
      g.motivo === motivo &&
      JSON.stringify(g.franjas) === JSON.stringify(franjas);
    if (sigue) g.hasta = fecha;
    else grupos.push({ desde: fecha, hasta: fecha, modalidad, franjas, motivo });
  }
  return grupos;
}

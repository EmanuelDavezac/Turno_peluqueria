import type { ConfigDia, DiaSemana, Excepcion, Franja, Modalidad, Turno } from '@/domain/types';
import { supabase } from './client';
import { leerTodo } from './paginar';
import { aExcepcion, aSemana, aTurno, type FilaExcepcion, type FilaSemana, type FilaTurno } from './mapeo';

/** Una escritura que no tocó ninguna fila es un fallo (RLS filtra en silencio): nunca se muestra como éxito. */
const SIN_PERMISO = { code: '42501', message: 'ninguna fila afectada' };

export async function leerHorarios(): Promise<{ semana: ConfigDia[]; excepciones: Excepcion[] }> {
  const [s, e] = await Promise.all([
    supabase.from('semana').select('dia, modalidad, franjas').order('dia'),
    supabase.from('excepciones').select('id, fecha, modalidad, franjas, motivo').order('fecha'),
  ]);
  if (s.error) throw s.error;
  if (e.error) throw e.error;
  return {
    semana: (s.data as FilaSemana[]).map(aSemana),
    excepciones: (e.data as FilaExcepcion[]).map(aExcepcion),
  };
}

export async function guardarDia(dia: DiaSemana, cambios: { modalidad?: Modalidad; franjas?: Franja[] }): Promise<void> {
  const { data, error } = await supabase.from('semana').update(cambios).eq('dia', dia).select('dia');
  if (error) throw error;
  if (!data?.length) throw SIN_PERMISO;
}

/** Una sola excepción por fecha: la nueva reemplaza a la anterior (igual que en el modo local). Se guardan todas o ninguna. */
export async function crearExcepciones(es: Omit<Excepcion, 'id'>[]): Promise<Excepcion[]> {
  const filas = es.map((e) => ({ fecha: e.fecha, modalidad: e.modalidad, franjas: e.franjas, motivo: e.motivo ?? null }));
  const { data, error } = await supabase
    .from('excepciones')
    .upsert(filas, { onConflict: 'fecha' })
    .select('id, fecha, modalidad, franjas, motivo');
  if (error) throw error;
  if (!data?.length) throw SIN_PERMISO;
  return (data as FilaExcepcion[]).map(aExcepcion);
}

export const crearExcepcion = async (e: Omit<Excepcion, 'id'>): Promise<Excepcion> => (await crearExcepciones([e]))[0];

export async function borrarExcepcion(id: string): Promise<void> {
  const { data, error } = await supabase.from('excepciones').delete().eq('id', id).select('id');
  if (error) throw error;
  if (!data?.length) throw SIN_PERMISO;
}

export async function borrarExcepciones(desde: string, hasta: string): Promise<void> {
  const { data, error } = await supabase.from('excepciones').delete().gte('fecha', desde).lte('fecha', hasta).select('id');
  if (error) throw error;
  if (!data?.length) throw SIN_PERMISO;
}

export type TurnoConContacto = Turno & { nombre: string; whatsapp: string };

/** Turnos vivos de hoy en adelante, con los datos para avisarle al cliente (regla 8). */
export async function turnosVivos(hoy: string): Promise<TurnoConContacto[]> {
  const filas = await leerTodo<unknown>((desde, hasta) =>
    supabase
      .from('turnos')
      .select('id, fecha, hora, profesional_id, servicio_id, cliente_id, estado, origen, duracion_min, clientes(nombre, whatsapp)')
      .gte('fecha', hoy)
      .in('estado', ['reservado', 'llego'])
      .order('fecha')
      .order('id')
      .range(desde, hasta),
  );
  return (filas as (FilaTurno & { clientes: { nombre: string; whatsapp: string } | null })[]).map((f) => ({
    ...aTurno(f), nombre: f.clientes?.nombre ?? 'Cliente', whatsapp: f.clientes?.whatsapp ?? '',
  }));
}

export async function cancelarTurnos(ids: string[]): Promise<void> {
  const { error } = await supabase.rpc('cancelar_turnos', { p_ids: ids });
  if (error) throw error;
}

import { BACKEND } from '@/data/backend';
import { useStore } from '@/data/local/store';
import type { ConfigDia, DiaSemana, Excepcion, Franja, Modalidad } from '@/domain/types';
import type { TurnoConContacto } from './supabase/horarios';
import { useEscritor, type EstadoGuardado } from './escritor';
import { listo, useCargar, type Cargable } from './recurso';

export type CambiosDia = { modalidad?: Modalidad; franjas?: Franja[] };

/** Lo que las pantallas usan de horarios, venga de localStorage o de Supabase. */
export interface HorariosVista {
  semana: ConfigDia[];
  excepciones: Excepcion[];
  /** Se ve al instante y se guarda solo (ver `guardado`). */
  setDia(dia: DiaSemana, cambios: CambiosDia): void;
  /** Igual que `setDia` pero espera a que se guarde (y falla si no se pudo). Para cambios que van seguidos de otra acción. */
  setDiaYa(dia: DiaSemana, cambios: CambiosDia): Promise<void>;
  /** Una por fecha (un rango son varias). */
  addExcepciones(es: Omit<Excepcion, 'id'>[]): Promise<void>;
  /** Quita las de `desde` a `hasta`, ambas incluidas. */
  removeExcepciones(desde: string, hasta: string): Promise<void>;
  /** Turnos que podría pisar un cambio de modalidad. En Supabase se piden en el momento. */
  turnos(hoy: string): Promise<TurnoConContacto[]>;
  nombreLocal(): Promise<string>;
  cancelarTurnos(ids: string[]): Promise<void>;
  guardado: EstadoGuardado;
  reintentarGuardado(): void;
}

const porFecha = (a: Excepcion, b: Excepcion) => a.fecha.localeCompare(b.fecha);
const api = () => import('./supabase/horarios');

function useHorariosLocal(): Cargable<HorariosVista> {
  const s = useStore();
  return listo({
    semana: s.semana,
    excepciones: s.excepciones,
    setDia: s.setDia,
    setDiaYa: async (dia, cambios) => s.setDia(dia, cambios),
    addExcepciones: async (es) => es.forEach(s.addExcepcion),
    removeExcepciones: async (desde, hasta) =>
      s.excepciones.filter((x) => x.fecha >= desde && x.fecha <= hasta).forEach((x) => s.removeExcepcion(x.id)),
    turnos: async () => {
      const { turnos, clientes, servicios } = useStore.getState();
      return turnos.map((t) => {
        const c = clientes.find((x) => x.id === t.clienteId);
        const duracionMin = t.duracionMin ?? servicios.find((x) => x.id === t.servicioId)?.duracionMin;
        return { ...t, duracionMin, nombre: c?.nombre ?? 'Cliente', whatsapp: c?.whatsapp ?? '' };
      });
    },
    nombreLocal: async () => useStore.getState().local.nombre,
    cancelarTurnos: async (ids) => s.cancelarTurnos(ids),
    guardado: { estado: 'ok' },
    reintentarGuardado: () => {},
  });
}

function useHorariosSupabase(): Cargable<HorariosVista> {
  const { estado, recargar, setDatos } = useCargar(() => api().then((m) => m.leerHorarios()));
  const { escritor, guardado } = useEscritor();

  if (estado.estado === 'cargando') return estado;
  if (estado.estado === 'error') return { estado: 'error', mensaje: estado.mensaje, reintentar: recargar };
  const { semana, excepciones } = estado.datos;

  return listo({
    semana,
    excepciones,
    setDia: (dia, cambios) => {
      setDatos((d) => ({ ...d, semana: d.semana.map((x) => (x.dia === dia ? { ...x, ...cambios } : x)) }));
      escritor.programar(`dia:${dia}`, cambios, async (c) => (await api()).guardarDia(dia, c));
    },
    setDiaYa: async (dia, cambios) => {
      const antes = semana.find((x) => x.dia === dia);
      setDatos((d) => ({ ...d, semana: d.semana.map((x) => (x.dia === dia ? { ...x, ...cambios } : x)) }));
      try {
        await (await api()).guardarDia(dia, cambios);
      } catch (e) {
        // No quedó guardado: la pantalla vuelve a lo que realmente hay en la base.
        if (antes) setDatos((d) => ({ ...d, semana: d.semana.map((x) => (x.dia === dia ? antes : x)) }));
        throw e;
      }
    },
    addExcepciones: async (es) => {
      const nuevas = await (await api()).crearExcepciones(es);
      const fechas = new Set(nuevas.map((n) => n.fecha));
      setDatos((d) => ({ ...d, excepciones: [...d.excepciones.filter((x) => !fechas.has(x.fecha)), ...nuevas].sort(porFecha) }));
    },
    removeExcepciones: async (desde, hasta) => {
      await (await api()).borrarExcepciones(desde, hasta);
      setDatos((d) => ({ ...d, excepciones: d.excepciones.filter((x) => x.fecha < desde || x.fecha > hasta) }));
    },
    turnos: async (hoy) => (await api()).turnosVivos(hoy),
    nombreLocal: async () => (await import('./supabase/negocio')).leerNombreNegocio(),
    cancelarTurnos: async (ids) => (await api()).cancelarTurnos(ids),
    guardado,
    reintentarGuardado: () => escritor.reintentar(),
  });
}

/** Con `VITE_BACKEND=supabase` trae los datos de la base; si no, usa la demo local. */
export const useHorarios: () => Cargable<HorariosVista> = BACKEND === 'supabase' ? useHorariosSupabase : useHorariosLocal;

import { useEffect, useRef, useState } from 'react';
import { BotonWhatsApp } from '@/components/BotonWhatsApp';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import type { TurnoConContacto } from '@/data/supabase/horarios';
import { mensajeCancelacion } from '@/domain/whatsapp';
import { fechaLarga } from '@/lib/format';
import { AvisoError, AvisoGuardado, Pantalla } from '@/components/EstadoCarga';
import { useHoy } from '@/data/local/store';
import { describirError } from '@/data/errores';
import { useHorarios, type HorariosVista } from '@/data/useHorarios';
import { DIAS_NOMBRE, DIAS_ORDEN } from '@/domain/modalidad';
import { turnosFueraDeHorario, turnosQueQuedanAfuera } from '@/domain/impacto';
import type { DiaSemana, Excepcion, Franja, Modalidad } from '@/domain/types';
import { ConfirmCambioModalidad, type Decision } from './ConfirmCambioModalidad';
import { DiaCard } from './DiaCard';
import { ExcepcionForm, ListaExcepciones } from './Excepciones';
import { VistaPreviaCliente } from './VistaPreviaCliente';

type Pendiente =
  | { tipo: 'semana'; dia: DiaSemana; modalidad: Modalidad; turnos: TurnoConContacto[] }
  | { tipo: 'excepcion'; data: Omit<Excepcion, 'id'>[]; turnos: TurnoConContacto[] };

const plural = (d: string) => (d.endsWith('s') ? d : `${d}s`);
const FRANJA_DEFAULT: Franja[] = [{ desde: '09:00', hasta: '13:00' }];

export function HorariosPage() {
  const horarios = useHorarios();
  return (
    <Pantalla recurso={horarios} texto="Cargando horarios…">
      {(h) => <HorariosContenido h={h} />}
    </Pantalla>
  );
}

type Fallo = { mensaje: string; reintentar: () => void };

function HorariosContenido({ h }: { h: HorariosVista }) {
  const { semana, excepciones, setDia, addExcepciones, removeExcepciones } = h;
  const hoy = useHoy();
  const [pendiente, setPendiente] = useState<Pendiente | null>(null);
  const [cancelados, setCancelados] = useState<TurnoConContacto[]>([]);
  const [vivos, setVivos] = useState<TurnoConContacto[]>([]);
  const [sinRevisar, setSinRevisar] = useState(false);
  const [local, setLocal] = useState('');
  const [version, setVersion] = useState(0);
  const hRef = useRef(h);
  hRef.current = h;

  // Se vuelven a pedir con cada cambio de horarios (y tras cancelar) para revisar que ninguno quede afuera.
  useEffect(() => {
    let vigente = true;
    Promise.all([hRef.current.turnos(hoy), hRef.current.nombreLocal()]).then(
      ([t, n]) => {
        if (!vigente) return;
        setVivos(t);
        setLocal(n);
        setSinRevisar(false);
      },
      () => vigente && setSinRevisar(true),
    );
    return () => {
      vigente = false;
    };
  }, [hoy, semana, excepciones, version]);
  const afuera = turnosFueraDeHorario(vivos, { semana, excepciones }, hoy);
  const avisoDe = (t: TurnoConContacto) =>
    mensajeCancelacion({ nombre: t.nombre, local, dia: fechaLarga(t.fecha), hora: t.hora, link: `${window.location.origin}/reservas` });
  const [fallo, setFallo] = useState<Fallo | null>(null);

  /** Corre una acción contra el servidor; si falla, muestra el motivo con "Reintentar". */
  const ejecutar = async (accion: () => Promise<void>): Promise<boolean> => {
    setFallo(null);
    try {
      await accion();
      return true;
    } catch (e) {
      setFallo({ mensaje: describirError(e), reintentar: () => void ejecutar(accion) });
      return false;
    }
  };

  const cambiosSemana = (dia: DiaSemana, modalidad: Modalidad) => {
    const actual = semana.find((d) => d.dia === dia)!;
    return { modalidad, franjas: modalidad !== 'cerrado' && !actual.franjas.length ? FRANJA_DEFAULT : actual.franjas };
  };

  const onModalidad = (dia: DiaSemana, modalidad: Modalidad) => {
    void ejecutar(async () => {
      // Los turnos se piden ahora (no al abrir la pantalla): así el aviso refleja lo que hay realmente.
      const turnos = await h.turnos(hoy);
      const afectados = turnosQueQuedanAfuera(
        turnos,
        { semana, excepciones },
        { semana: semana.map((d) => (d.dia === dia ? { ...d, ...cambiosSemana(dia, modalidad) } : d)), excepciones },
        hoy,
      );
      if (afectados.length) setPendiente({ tipo: 'semana', dia, modalidad, turnos: afectados });
      else setDia(dia, cambiosSemana(dia, modalidad));
    });
  };

  const onAgregarExcepcion = (data: Omit<Excepcion, 'id'>[]) => {
    void ejecutar(async () => {
      const turnos = await h.turnos(hoy);
      const fechas = new Set(data.map((e) => e.fecha));
      const nuevas = [...excepciones.filter((e) => !fechas.has(e.fecha)), ...data.map((e) => ({ ...e, id: e.fecha }))];
      const afectados = turnosQueQuedanAfuera(turnos, { semana, excepciones }, { semana, excepciones: nuevas }, hoy);
      if (afectados.length) setPendiente({ tipo: 'excepcion', data, turnos: afectados });
      else await addExcepciones(data);
    });
  };

  const decidir = (d: Decision) => {
    if (!pendiente) return;
    const p = pendiente;
    setPendiente(null);
    void (async () => {
      // 1) el cambio de horario (esperando a que se guarde); 2) recién después, cancelar.
      //    Si falla el paso 2 el horario ya quedó guardado y "Reintentar" repite solo la cancelación.
      const cambio = p.tipo === 'semana' ? () => h.setDiaYa(p.dia, cambiosSemana(p.dia, p.modalidad)) : () => addExcepciones(p.data);
      if (!(await ejecutar(cambio))) return;
      if (d === 'cancelar' && (await ejecutar(() => h.cancelarTurnos(p.turnos.map((t) => t.id))))) {
        setCancelados(p.turnos);
        setVersion((v) => v + 1);
      }
    })();
  };

  const descripcion = !pendiente
    ? ''
    : pendiente.tipo === 'semana'
      ? `Los ${plural(DIAS_NOMBRE[pendiente.dia].toLowerCase())} próximos pasan a "${pendiente.modalidad}" y`
      : pendiente.data.length > 1
        ? 'Esas fechas pasan a ser excepción y'
        : 'Esa fecha pasa a ser excepción y';

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <header>
        <h1 className="text-3xl font-bold">Horarios y modalidad</h1>
        <p className="mt-1 max-w-2xl text-mute">
          Definí cómo atiende cada día: con turno, por orden de llegada, mixto o cerrado. La página de reservas se actualiza al instante.
        </p>
      </header>

      {fallo && <AvisoError mensaje={fallo.mensaje} onReintentar={fallo.reintentar} onCerrar={() => setFallo(null)} />}

      {afuera.length > 0 && (
        <section role="alert" className="rounded-2xl border-2 border-red-500 bg-surface p-4">
          <h2 className="font-bold">Hay {afuera.length} turno(s) reservado(s) fuera de horario</h2>
          <p className="text-sm text-mute">Esos clientes van a venir igual. Ajustá el horario, o cancelalos desde la Agenda de ese día.</p>
          <ul className="mt-2 text-sm">
            {afuera.map((t) => (
              <li key={t.id} className="first-letter:uppercase">
                {fechaLarga(t.fecha)} · {t.hora} · {t.nombre}
              </li>
            ))}
          </ul>
        </section>
      )}
      {sinRevisar && <p role="alert" className="text-sm font-medium text-red-600">No se pudo revisar si hay turnos fuera de horario.</p>}

      <div className="grid gap-8 lg:grid-cols-[1fr_20rem]">
        <div className="space-y-8">
          <section aria-labelledby="semana" className="space-y-3">
            <h2 id="semana" className="text-xl font-bold">
              Semana tipo
            </h2>
            <div className="grid gap-3 md:grid-cols-2">
              {DIAS_ORDEN.map((d) => {
                const cfg = semana.find((x) => x.dia === d)!;
                return (
                  <DiaCard
                    key={d}
                    cfg={cfg}
                    onModalidad={(m) => onModalidad(d, m)}
                    onFranjas={(f) => setDia(d, { franjas: f })}
                  />
                );
              })}
            </div>
          </section>

          <section aria-labelledby="excepciones" className="space-y-3">
            <h2 id="excepciones" className="text-xl font-bold">
              Excepciones por fecha
            </h2>
            <p className="text-sm text-mute">Una excepción pisa la configuración semanal para ese día puntual (feriados, cierres, horarios especiales).</p>
            <ListaExcepciones excepciones={excepciones} onQuitar={(desde, hasta) => void ejecutar(() => removeExcepciones(desde, hasta))} />
            <ExcepcionForm minFecha={hoy} onAgregar={onAgregarExcepcion} />
          </section>
        </div>

        <aside className="lg:sticky lg:top-6 lg:self-start">
          <VistaPreviaCliente semana={semana} excepciones={excepciones} hoy={hoy} />
        </aside>
      </div>

      <AvisoGuardado guardado={h.guardado} onReintentar={h.reintentarGuardado} />

      <ConfirmCambioModalidad
        cantidad={pendiente?.turnos.length ?? 0}
        descripcion={descripcion}
        onDecidir={decidir}
        onVolver={() => setPendiente(null)}
      />

      <Dialog open={cancelados.length > 0} onClose={() => setCancelados([])} title="Turnos cancelados: avisá a cada cliente">
        <p className="text-sm text-mute">Se abre WhatsApp con el mensaje escrito; falta que toques enviar.</p>
        <ul className="mt-3 max-h-80 space-y-3 overflow-y-auto">
          {cancelados.map((t) => (
            <li key={t.id} className="space-y-1">
              <p className="text-sm font-semibold first-letter:uppercase">{fechaLarga(t.fecha)} · {t.hora} · {t.nombre}</p>
              <BotonWhatsApp numero={t.whatsapp} mensaje={avisoDe(t)} texto="Avisar por WhatsApp" className="w-full" />
            </li>
          ))}
        </ul>
        <Button variante="ghost" className="mt-4 w-full" onClick={() => setCancelados([])}>
          Cerrar
        </Button>
      </Dialog>
    </div>
  );
}

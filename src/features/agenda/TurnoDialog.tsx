import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { BotonWhatsApp } from '@/components/BotonWhatsApp';
import { AvisoError } from '@/components/EstadoCarga';
import { describirError } from '@/data/errores';
import type { AgendaVista } from '@/data/useAgendaDia';
import { armarMensaje } from '@/domain/recordatorio';
import { mensajeCancelacion } from '@/domain/whatsapp';
import { fechaLarga, formatARS } from '@/lib/format';
import { CobroDialog } from '@/features/caja/CobroDialog';

const ESTADO: Record<string, string> = {
  reservado: 'Reservado',
  llego: 'Ya llegó',
  atendido: 'Atendido y cobrado',
  ausente: 'No vino',
  cancelado: 'Cancelado',
};

/** Acciones sobre un turno: marcar llegó, cobrar, ausente, cancelar, reenviar recordatorio. */
export function TurnoDialog({ turnoId, agenda, onCerrar }: { turnoId: string | null; agenda: AgendaVista; onCerrar: () => void }) {
  const { turnos, clientes, servicios, profesionales, local, plantilla, setEstadoTurno, cobrarTurno } = agenda;
  const [cobrando, setCobrando] = useState(false);
  const [confirmandoCancelar, setConfirmandoCancelar] = useState(false);
  const [recienCancelado, setRecienCancelado] = useState(false);
  const [error, setError] = useState('');
  const [ocupado, setOcupado] = useState(false);

  const t = turnos.find((x) => x.id === turnoId);
  if (!t) return null;
  const cliente = clientes.find((c) => c.id === t.clienteId);
  const servicio = servicios.find((s) => s.id === t.servicioId);
  const prof = profesionales.find((p) => p.id === t.profesionalId);
  const vivo = t.estado === 'reservado' || t.estado === 'llego';

  const cerrar = () => {
    setCobrando(false);
    setConfirmandoCancelar(false);
    setRecienCancelado(false);
    setError('');
    onCerrar();
  };

  /** Corre el cambio en el servidor: si sale bien cierra; si falla, deja el diálogo abierto con el motivo. */
  const hacer = async (accion: () => Promise<void>, alTerminar: () => void = cerrar) => {
    if (ocupado) return;
    setError('');
    setOcupado(true);
    try {
      await accion();
      alTerminar();
    } catch (e) {
      setError(describirError(e));
    } finally {
      setOcupado(false);
    }
  };

  const recordatorio = () =>
    armarMensaje(plantilla, {
      nombre: (cliente?.nombre ?? '').split(' ')[0], local: local.nombre, dia: fechaLarga(t.fecha),
      hora: t.hora, profesional: prof?.nombre ?? '',
    });
  const avisoCancelacion = () =>
    mensajeCancelacion({
      nombre: cliente?.nombre ?? '', local: local.nombre, dia: fechaLarga(t.fecha), hora: t.hora,
      link: `${window.location.origin}/reservas`,
    });

  return (
    <>
      <Dialog open={!cobrando} onClose={cerrar} title={`${t.hora} · ${cliente?.nombre ?? 'Cliente'}`}>
        <dl className="space-y-1 text-sm">
          <div className="flex justify-between gap-4"><dt className="text-mute">Servicio</dt><dd className="font-semibold">{servicio?.nombre} · {servicio?.duracionMin} min</dd></div>
          <div className="flex justify-between gap-4"><dt className="text-mute">Profesional</dt><dd className="font-semibold">{prof?.nombre}</dd></div>
          <div className="flex justify-between gap-4"><dt className="text-mute">WhatsApp</dt><dd className="font-semibold">{cliente?.whatsapp || '—'}</dd></div>
          <div className="flex justify-between gap-4"><dt className="text-mute">Origen</dt><dd className="font-semibold">{t.origen === 'online' ? 'Online' : 'Local'}</dd></div>
          <div className="flex justify-between gap-4"><dt className="text-mute">Estado</dt><dd className="font-semibold">{ESTADO[t.estado]}</dd></div>
        </dl>

        {(recienCancelado || t.estado === 'cancelado') && (
          <div className="mt-4 space-y-2">
            <p role="status" className="text-sm font-medium">Turno cancelado. Avisale al cliente:</p>
            <BotonWhatsApp numero={cliente?.whatsapp ?? ''} mensaje={avisoCancelacion()} texto="Avisar por WhatsApp" className="w-full" />
          </div>
        )}

        {error && (
          <div className="mt-4">
            <AvisoError mensaje={error} onCerrar={() => setError('')} />
          </div>
        )}

        {vivo && confirmandoCancelar && (
          <div className="mt-5 space-y-3" role="alertdialog" aria-label="Confirmar cancelación">
            <p className="text-sm font-medium">
              ¿Cancelar el turno de {cliente?.nombre ?? 'este cliente'} a las {t.hora}? El horario va a quedar libre para otros clientes.
            </p>
            <div className="grid grid-cols-2 gap-2">
              <Button variante="ghost" disabled={ocupado} onClick={() => setConfirmandoCancelar(false)}>
                No, volver
              </Button>
              <Button variante="danger" disabled={ocupado} onClick={() =>
                  void hacer(() => setEstadoTurno(t.id, 'cancelado'), () => {
                    setConfirmandoCancelar(false);
                    setRecienCancelado(true);
                  })
                }
              >
                {ocupado ? 'Guardando…' : 'Sí, cancelar'}
              </Button>
            </div>
          </div>
        )}

        {vivo && !confirmandoCancelar && (
          <div className="mt-5 grid grid-cols-2 gap-2">
            {t.estado === 'reservado' && (
              <Button variante="ghost" disabled={ocupado} onClick={() => void hacer(() => setEstadoTurno(t.id, 'llego'))}>
                Marcar que llegó
              </Button>
            )}
            <Button disabled={ocupado} onClick={() => setCobrando(true)}>Cobrar</Button>
            {cliente?.whatsapp && <BotonWhatsApp numero={cliente.whatsapp} mensaje={recordatorio()} texto="Enviar recordatorio" />}
            <Button variante="ghost" disabled={ocupado} onClick={() => void hacer(() => setEstadoTurno(t.id, 'ausente'))}>
              No vino
            </Button>
            <Button variante="danger" className="col-span-2" disabled={ocupado} onClick={() => setConfirmandoCancelar(true)}>
              Cancelar turno
            </Button>
          </div>
        )}
        <Button variante="ghost" className="mt-2 w-full" onClick={cerrar}>
          Cerrar
        </Button>
      </Dialog>

      <CobroDialog
        abierto={cobrando}
        titulo="Cobrar turno"
        detalle={`${cliente?.nombre} · ${servicio?.nombre} (${formatARS(servicio?.precio ?? 0)})`}
        montoInicial={servicio?.precio ?? 0}
        onCerrar={() => setCobrando(false)}
        onConfirmar={(medio, monto) => {
          // Vuelve al detalle del turno: si el cobro falla, el motivo se ve ahí.
          setCobrando(false);
          void hacer(() => cobrarTurno(t.id, medio, monto));
        }}
      />
    </>
  );
}

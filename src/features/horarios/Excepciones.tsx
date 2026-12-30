import { format, parseISO } from 'date-fns';
import { es } from 'date-fns/locale';
import { Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { ModalidadBadge } from '@/components/ui/Badge';
import { Segmented } from '@/components/ui/Segmented';
import { agruparExcepciones, fechasEnRango } from '@/domain/excepciones';
import { MODALIDADES, MODALIDAD_CLASES, MODALIDAD_LABEL, formatFranjas } from '@/domain/modalidad';
import type { Excepcion, Franja, Modalidad } from '@/domain/types';
import { FranjasEditor } from './FranjasEditor';

const input = 'w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm';

const fechaLarga = (f: string) => format(parseISO(f), "EEEE d 'de' MMMM", { locale: es });

export function ListaExcepciones({ excepciones, onQuitar }: { excepciones: Excepcion[]; onQuitar: (desde: string, hasta: string) => void }) {
  if (!excepciones.length) {
    return <p className="rounded-xl border border-dashed border-line p-4 text-sm text-mute">No hay excepciones cargadas.</p>;
  }
  return (
    <ul className="divide-y divide-line rounded-xl border border-line bg-surface">
      {agruparExcepciones(excepciones).map((e) => (
        <li key={e.desde} className="flex items-center gap-3 p-3">
          <div className="min-w-0 flex-1">
            <p className="font-semibold first-letter:uppercase">
              {e.desde === e.hasta ? fechaLarga(e.desde) : `Del ${fechaLarga(e.desde)} al ${fechaLarga(e.hasta)}`}
            </p>
            <p className="truncate text-sm text-mute">
              {e.modalidad === 'cerrado' ? 'Cerrado' : formatFranjas(e.franjas)}
              {e.motivo ? ` · ${e.motivo}` : ''}
            </p>
          </div>
          <ModalidadBadge modalidad={e.modalidad} />
          <button type="button" aria-label="Quitar excepción" onClick={() => onQuitar(e.desde, e.hasta)} className="rounded-lg p-2 text-mute hover:bg-sunken hover:text-ink">
            <Trash2 size={16} />
          </button>
        </li>
      ))}
    </ul>
  );
}

export function ExcepcionForm({ minFecha, onAgregar }: { minFecha: string; onAgregar: (es: Omit<Excepcion, 'id'>[]) => void }) {
  const [desde, setDesde] = useState('');
  const [hasta, setHasta] = useState('');
  const [modalidad, setModalidad] = useState<Modalidad>('cerrado');
  const [franjas, setFranjas] = useState<Franja[]>([{ desde: '08:30', hasta: '14:00' }]);
  const [motivo, setMotivo] = useState('');

  const abierto = modalidad !== 'cerrado';
  // Sin "hasta" es un solo día.
  const fechas = fechasEnRango(desde, hasta || desde);
  const puede = fechas.length > 0;

  const submit = () => {
    if (!puede) return;
    onAgregar(fechas.map((fecha) => ({ fecha, modalidad, franjas: abierto ? franjas : [], motivo: motivo.trim() || undefined })));
    setDesde('');
    setHasta('');
    setMotivo('');
  };

  return (
    <div className="space-y-3 rounded-xl border border-line bg-surface p-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="text-sm font-medium">
          Desde
          <input type="date" min={minFecha} value={desde} onChange={(e) => setDesde(e.target.value)} className={`${input} mt-1`} />
        </label>
        <label className="text-sm font-medium">
          Hasta (opcional)
          <input type="date" min={desde || minFecha} value={hasta} onChange={(e) => setHasta(e.target.value)} className={`${input} mt-1`} />
        </label>
        <label className="text-sm font-medium">
          Motivo (opcional)
          <input type="text" placeholder="Ej: Feriado" value={motivo} onChange={(e) => setMotivo(e.target.value)} className={`${input} mt-1`} />
        </label>
      </div>
      <Segmented
        label="Modalidad de la excepción"
        value={modalidad}
        onChange={setModalidad}
        opciones={MODALIDADES.map((m) => ({ value: m, label: MODALIDAD_LABEL[m], activeClass: MODALIDAD_CLASES[m].solid }))}
      />
      {abierto && <FranjasEditor franjas={franjas} onChange={setFranjas} />}
      {desde && hasta && !puede && (
        <p role="alert" className="text-sm font-medium text-red-600">"Hasta" tiene que ser igual o posterior a "Desde", y el rango de un año como máximo.</p>
      )}
      <Button onClick={submit} disabled={!puede}>
        Agregar excepción
      </Button>
    </div>
  );
}

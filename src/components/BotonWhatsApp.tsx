import { MessageCircle } from 'lucide-react';
import { linkWhatsapp } from '@/domain/whatsapp';

/** Abre WhatsApp con el mensaje ya escrito; lo envía la persona. */
export function BotonWhatsApp({ numero, mensaje, texto, className = '' }: { numero: string; mensaje: string; texto: string; className?: string }) {
  const link = linkWhatsapp(numero, mensaje);
  if (!link) {
    return <p className="text-sm text-mute">{numero ? `No se puede abrir WhatsApp con "${numero}" (¿falta la característica?).` : 'Sin WhatsApp cargado.'}</p>;
  }
  return (
    <a
      href={link}
      target="_blank"
      rel="noreferrer"
      className={`inline-flex items-center justify-center gap-2 rounded-xl border border-line bg-surface px-4 py-2.5 text-sm font-semibold hover:bg-sunken ${className}`}
    >
      <MessageCircle size={16} aria-hidden /> {texto}
    </a>
  );
}

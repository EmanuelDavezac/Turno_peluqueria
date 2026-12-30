/**
 * Número en el formato que pide wa.me. Para celulares argentinos: 54 9 + característica + número,
 * sin el 0 ni el 15. `null` si faltan dígitos (por ejemplo, sin característica).
 */
export function numeroWhatsapp(crudo: string): string | null {
  let d = crudo.replace(/\D/g, '').replace(/^00/, '');
  const conPais = d.startsWith('54') && d.length >= 12;
  if (conPais) d = d.slice(2).replace(/^9/, '');
  else if (crudo.trim().startsWith('+')) return d.length >= 8 ? d : null; // otro país
  d = d.replace(/^0/, '');
  // Con el 15 quedan 12 dígitos: va después de una característica de 2, 3 o 4.
  if (d.length === 12) d = d.replace(/^(11|\d{3,4}?)15/, '$1');
  return d.length === 10 ? `549${d}` : null;
}

export function linkWhatsapp(numero: string, mensaje: string): string | null {
  const n = numeroWhatsapp(numero);
  return n ? `https://wa.me/${n}?text=${encodeURIComponent(mensaje)}` : null;
}

export function mensajeCancelacion(d: { nombre: string; local: string; dia: string; hora: string; link: string }): string {
  const nombre = d.nombre.trim().split(' ')[0];
  return `Hola ${nombre}! Se canceló tu turno en ${d.local} del ${d.dia} a las ${d.hora}. Podés sacar otro acá: ${d.link}`;
}

import { describe, expect, it } from 'vitest';
import { linkWhatsapp, numeroWhatsapp } from './whatsapp';

describe('numeroWhatsapp', () => {
  it.each(['3496 123456', '03496 15 123456', '+54 9 3496 123456', '+54 3496 123456', '5493496123456'])('normaliza %s', (n) => {
    expect(numeroWhatsapp(n)).toBe('5493496123456');
  });

  it('saca el 15 de Buenos Aires', () => {
    expect(numeroWhatsapp('011 15 2345 6789')).toBe('5491123456789');
  });

  it('respeta otros países y rechaza números incompletos', () => {
    expect(numeroWhatsapp('+598 99 123 456')).toBe('59899123456');
    expect(numeroWhatsapp('15123456')).toBeNull();
    expect(linkWhatsapp('', 'hola')).toBeNull();
  });
});

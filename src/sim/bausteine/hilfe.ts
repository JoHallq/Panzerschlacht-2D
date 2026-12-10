/** Kleine Helfer für die Bausteine aus Paket 2. */
import type { BausteinRef } from '../weapons';

/** Zahlenwert eines Bausteins; ohne Eintrag gilt der Vorgabewert. */
export function zahl(ref: BausteinRef, name: string, vorgabe: number): number {
  const v = ref[name];
  return typeof v === 'number' ? v : vorgabe;
}

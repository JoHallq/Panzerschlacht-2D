/** Kleine Helfer für die Bausteine aus Paket 4. */
import type { Terrain } from '../terrain';
import type { BausteinRef } from '../weapons';

/** Zahlenwert eines Bausteins mit Standard, falls die Waffe ihn nicht setzt. */
export function wert(ref: BausteinRef, name: string, standard: number): number {
  const v = ref[name];
  return typeof v === 'number' ? v : standard;
}

/**
 * Luftpixel direkt über dem Boden in Spalte x, von y aus gesucht (höchstens 60 Pixel weit):
 * steckt (x, y) im Boden, geht es nach oben, sonst nach unten bis zum Boden.
 */
export function bodenY(t: Terrain, x: number, y: number): number {
  let yy = y;
  if (t.isSolid(x, yy)) {
    for (let i = 0; i < 60 && t.isSolid(x, yy); i++) yy--;
    return yy;
  }
  for (let i = 0; i < 60 && yy < t.height - 1 && !t.isSolid(x, yy + 1); i++) yy++;
  return yy;
}

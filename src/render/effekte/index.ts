/**
 * Zeichnen der Effekte aus world.effekte (Flammen, Wolken, Funken …), nach art.
 * Jedes Paket trägt seine Zeichner in seiner eigenen Liste ein (paket2.ts bis paket4.ts).
 * Effekte ohne eigenen Zeichner erscheinen als kleiner violetter Punkt.
 * Auch Geschosse können je nach Waffe anders aussehen: GESCHOSS_ZEICHNER nach Baustein-art.
 */
import type { Effekt } from '../../sim/bausteine';
import type { Projectile } from '../../sim/projectile';
import { NEON, leuchten } from '../neon';
import { PAKET2_ZEICHNER } from './paket2';
import { PAKET3_ZEICHNER } from './paket3';
import { PAKET4_ZEICHNER } from './paket4';
import type { EffektZeichner } from './typ';

export type { EffektZeichner, GeschossZeichner } from './typ';

const ZEICHNER = new Map<string, EffektZeichner>();
for (const liste of [PAKET2_ZEICHNER, PAKET3_ZEICHNER, PAKET4_ZEICHNER]) {
  for (const [art, z] of Object.entries(liste.effekte)) ZEICHNER.set(art, z);
}
const GESCHOSSE = new Map(
  [PAKET2_ZEICHNER, PAKET3_ZEICHNER, PAKET4_ZEICHNER].flatMap((l) =>
    Object.entries(l.geschosse ?? {}),
  ),
);

/** Zeichnet einen Effekt; tick ist der aktuelle Welt-Tick. */
export function zeichneEffekt(c: CanvasRenderingContext2D, e: Effekt, tick: number): void {
  const z = ZEICHNER.get(e.art);
  if (z) {
    z(c, e, tick);
    return;
  }
  c.save();
  c.fillStyle = NEON.violett;
  leuchten(c, NEON.violett, 6, () => {
    c.beginPath();
    c.arc(e.x, e.y, 3, 0, Math.PI * 2);
    c.fill();
  });
  c.restore();
}

/**
 * Eigener Zeichner für ein Geschoss, wenn eine seiner Baustein-arten einen hat; sonst undefined
 * (dann zeichnet matchAnsicht den normalen gelben Punkt).
 */
export function geschossZeichner(
  arten: readonly string[],
): ((c: CanvasRenderingContext2D, p: Projectile, tick: number) => void) | undefined {
  for (const a of arten) {
    const z = GESCHOSSE.get(a);
    if (z) return z;
  }
  return undefined;
}

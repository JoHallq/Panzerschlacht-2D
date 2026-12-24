/**
 * Sprung des Kraterkönigs (Boss „krater“): Er setzt sich an eine andere sichere Stelle der Map,
 * damit man neu einzielen muss. Sicher heißt: Boden unter den Ketten, nicht zu schief, nicht in
 * einem tiefen Loch, nicht in der Lava und nicht auf einem anderen Panzer. Gibt es nach viel
 * Zerstörung keine solche Stelle, werden die Ansprüche Schritt für Schritt gesenkt; gibt es gar
 * keine, bleibt er stehen. Ganzzahlig, der Zufall kommt aus der Welt.
 */
import { FP_ONE, toFp } from './fixed';
import { LAVA_SCHRITT } from './lava';
import { TANK_HALF_W, tankCol, tankFoot, updateTilt, type Tank } from './tank';
import type { World } from './world';

interface Anspruch {
  /** Mindestens so weit (Pixel waagerecht) von der jetzigen Stelle weg. */
  weg: number;
  /** Mindestens so weit von jedem anderen lebenden Panzer. */
  abstand: number;
  /** Auch auf ebenen Stand und auf die Grubentiefe achten. */
  eben: boolean;
}

export const SPRUNG_ANSPRUECHE: readonly Anspruch[] = [
  { weg: 250, abstand: 150, eben: true },
  { weg: 150, abstand: 80, eben: true },
  { weg: 100, abstand: 40, eben: false },
];
/** Die Kandidaten liegen so viele Pixel auseinander. */
const RASTER = 4;
/** So viel Abstand über die halbe Panzerbreite hinaus zum Rand der Map. */
const RAND_PLUS = 8;

/** Steht ein Panzer in Spalte col eben genug und nicht tief unter dem Umland? */
function istEben(w: World, col: number): boolean {
  const t = w.terrain;
  const h = t.surfaceY(col);
  const links = t.surfaceY(col - TANK_HALF_W);
  const rechts = t.surfaceY(col + TANK_HALF_W);
  if (Math.abs(links - rechts) > 18 || Math.abs(links - h) > 14 || Math.abs(rechts - h) > 14) {
    return false;
  }
  return h - t.surfaceY(col - 60) <= 70 && h - t.surfaceY(col + 60) <= 70;
}

/** Alle Spalten, die den Anspruch erfüllen. */
export function sprungZiele(w: World, boss: Tank, a: Anspruch): number[] {
  const t = w.terrain;
  // schon für den nächsten Anstieg trocken
  const lava = w.lava.ab > 0 ? w.lava.hoehe + LAVA_SCHRITT : 0;
  const aus: number[] = [];
  // erst hier: tank.ts und boss.ts laden sich gegenseitig, oben wäre TANK_HALF_W noch leer
  const rand = TANK_HALF_W + RAND_PLUS;
  for (let col = rand; col < t.width - rand; col += RASTER) {
    if (Math.abs(col - tankCol(boss)) < a.weg) continue;
    const fuss = t.surfaceY(col);
    if (fuss >= t.height || fuss > t.height - lava) continue;
    if (w.tanks.some((o) => o !== boss && o.hp > 0 && Math.abs(tankCol(o) - col) < a.abstand)) {
      continue;
    }
    if (a.eben && !istEben(w, col)) continue;
    aus.push(col);
  }
  return aus;
}

/** Versetzt den Boss an eine sichere Stelle; gibt false zurück, wenn es keine gibt. */
export function bossSpringt(w: World, boss: Tank): boolean {
  for (const a of SPRUNG_ANSPRUECHE) {
    const ziele = sprungZiele(w, boss, a);
    if (ziele.length === 0) continue;
    const col = ziele[w.rng.below(ziele.length)]!;
    const von = { x: tankCol(boss), y: tankFoot(boss) };
    boss.x = toFp(col) + FP_ONE / 2;
    boss.y = toFp(w.terrain.surfaceY(col));
    boss.vy = 0;
    updateTilt(boss, w.terrain);
    const nach = { x: col, y: tankFoot(boss) };
    w.observer?.boss?.(boss.id, 'sprung', undefined, { von, nach });
    return true;
  }
  return false;
}

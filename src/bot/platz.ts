/**
 * Platzwahl des Bots (2.14): Vor dem Zielen probiert er ein paar Plätze links und rechts aus,
 * fährt auf einer Kopie des Panzers dorthin (mit Treibstoff, Steigung, Fallen) und schätzt von
 * dort mit einer groben Suche, wie gut er treffen kann. Dazu kommen die Vorlieben der
 * Persönlichkeit (Höhe oder Nähe zum Gegner) und Kisten, über die er unterwegs fährt.
 * Lohnt sich kein Platz deutlich mehr als der jetzige, bleibt er stehen.
 * Als Generator (ein yield pro durchgerechnetem Schuss), wie die Schussplanung.
 */
import { fpToInt } from '../sim/fixed';
import { KISTE_H, KISTE_HALB } from '../sim/kisten';
import { inLava } from '../sim/lava';
import { applyGravity, drive, TANK_HALF_W, tankCol, tankFoot, type Tank } from '../sim/tank';
import { WEAPONS } from '../sim/weapons';
import type { World } from '../sim/world';
import { KISTE_WERT, chooseTarget, evaluateShot, side, type Sicht } from './bewertung';
import { platzVorliebe, type Persoenlichkeit } from './persoenlichkeit';

/** Ein Platz muss so viel besser sein (×1000 wie Schaden), damit der Bot hinfährt. */
export const PLATZ_SCHWELLE = 8000;
/** So viele Ticks fährt der Bot auf der Kopie höchstens. */
const FAHRT_MAX = 400;

export interface Platz {
  /** Zielspalte; der Bot fährt, bis er sie erreicht oder nicht weiterkommt. */
  spalte: number;
  score: number;
}

/** Fährt eine Kopie des Panzers Richtung spalte. Gibt die Kopie und die unterwegs geholten Kisten. */
export function probefahrt(world: World, tank: Tank, spalte: number): { t: Tank; kisten: number } {
  const t: Tank = { ...tank };
  const dir = spalte > tankCol(t) ? 1 : -1;
  const geholt = new Set<number>();
  for (let i = 0; i < FAHRT_MAX && tankCol(t) !== spalte; i++) {
    const vorher = t.x;
    const fiel = applyGravity(t, world.terrain);
    if (!fiel && !drive(t, world.terrain, dir) && t.x === vorher) break;
    if ((spalte - tankCol(t)) * dir < 0) break;
    for (const k of world.objekte.kisten) {
      if (k.art !== 'boden') continue;
      const nah = Math.abs(tankCol(t) - fpToInt(k.x)) <= TANK_HALF_W + KISTE_HALB;
      const ky = fpToInt(k.y);
      if (nah && tankFoot(t) > ky - KISTE_H && tankFoot(t) - 15 < ky) geholt.add(k.id);
    }
  }
  return { t, kisten: geholt.size };
}

/** Grobe Treffer-Schätzung von einem Platz aus (wenige Schüsse mit der einfachsten Waffe). */
function* grob(
  world: World,
  t: Tank,
  sicht: Sicht,
  tanks: readonly Tank[],
): Generator<void, number> {
  const ziel = chooseTarget(world, t);
  const dir = ziel && ziel.x < t.x ? -1 : 1;
  let best = -Infinity;
  for (let a = 75; a <= 825; a += 75) {
    for (let pw = 20; pw <= 100; pw += 10) {
      best = Math.max(best, evaluateShot(world, t, side(a, dir), pw, WEAPONS[0]!, sicht, tanks));
      yield;
    }
  }
  return best;
}

/**
 * Wählt den Platz: versatz sind die Abstände (Pixel), die er probiert; liegende Kisten in
 * Reichweite kommen als eigene Plätze dazu, wenn er Kisten beachtet.
 */
export function* platzSchritte(
  world: World,
  tankId: number,
  versatz: readonly number[],
  sicht: Sicht,
  pers: Persoenlichkeit,
  /** Spiegelhöhe der Lava: In solche Stellen fährt er nicht hinein. */
  lava = 0,
): Generator<void, Platz> {
  const tank = world.tank(tankId)!;
  const col = tankCol(tank);
  const jetzt = yield* grob(world, tank, sicht, world.tanks);
  let best: Platz = { spalte: col, score: jetzt };
  if (versatz.length === 0) return best;
  const weit = Math.max(...versatz.map(Math.abs));
  const spalten = versatz.map((v) => col + v);
  if (sicht.kisten) {
    for (const k of world.objekte.kisten) {
      const kx = fpToInt(k.x);
      if (k.art === 'boden' && Math.abs(kx - col) <= weit) spalten.push(kx);
    }
  }
  const ziel = chooseTarget(world, tank);
  const vorliebe = platzVorliebe(pers);
  for (const s of spalten) {
    if (s < 0 || s >= world.terrain.width) continue;
    const { t, kisten } = probefahrt(world, tank, s);
    if (tankCol(t) === col) continue;
    if (inLava(world, t, lava) && !inLava(world, tank, lava)) continue;
    const tanks = world.tanks.map((x) => (x.id === t.id ? t : x));
    let score = yield* grob(world, t, sicht, tanks);
    score += KISTE_WERT * 1000 * kisten;
    score += vorliebe.hoehe * (tankFoot(tank) - tankFoot(t));
    if (ziel) {
      const naeher = Math.abs(ziel.x - tank.x) - Math.abs(ziel.x - t.x);
      score += vorliebe.naehe * (naeher >> 8);
    }
    if (score > Math.max(best.score, jetzt + PLATZ_SCHWELLE)) best = { spalte: tankCol(t), score };
  }
  return best;
}

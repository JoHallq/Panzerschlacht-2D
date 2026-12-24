/**
 * Schussplanung des Bots: grobe Suche mit der einfachsten Flugbahn, dann jede Waffe aus dem
 * Vorrat an den besten Kandidaten, dann fein um den besten Schuss. Als Generator: Er hält nach
 * jedem durchgerechneten Schuss an (yield), damit der Bot die Suche auf mehrere Ticks verteilen
 * kann (2.14) und kein Frame lange hängt. planShot rechnet alles auf einmal.
 */
import { clamp } from '../sim/fixed';
import { WEAPONS, type WeaponDef } from '../sim/weapons';
import type { World } from '../sim/world';
import { waffenListe } from '../sim/vorrat';
import {
  VOLLE_SICHT,
  botWaffen,
  chooseTarget,
  evaluateShot,
  landePunkt,
  side,
  towardEnemy,
  type Sicht,
} from './bewertung';
import { waffenVorliebe, type Persoenlichkeit } from './persoenlichkeit';

export interface ShotPlan {
  angle: number;
  power: number;
  weaponId: number;
  /** Bewertung: erwarteter Schaden am Gegner mal 1000, minus Abstand des nächsten Einschlags. */
  score: number;
}

/** So viele Kandidaten aus der groben Suche werden mit allen Waffen bewertet. */
const CANDIDATES = 4;
/** Der Hügel des Baumeisters endet so weit vor ihm (Pixel), sonst träfe er sich selbst. */
export const DECKUNG_ABSTAND = 40;

function range(from: number, to: number, step: number): number[] {
  const out: number[] = [];
  for (let v = from; v <= to; v += step) out.push(v);
  return out;
}

/** Mit Persönlichkeit wiegt ein guter Schuss mit der Lieblingswaffe etwas mehr. */
function mitVorliebe(score: number, w: WeaponDef, p?: Persoenlichkeit): number {
  if (!p || score <= 0) return score;
  return Math.trunc((score * (100 + waffenVorliebe(p, w))) / 100);
}

/** Der beste Schuss ohne Zielfehler, Schritt für Schritt (ein yield pro durchgerechnetem Schuss). */
export function* planSchritte(
  world: World,
  tankId: number,
  sicht: Sicht = VOLLE_SICHT,
  pers?: Persoenlichkeit,
): Generator<void, ShotPlan> {
  const tank = world.tank(tankId)!;
  const dir = towardEnemy(world, tank);
  const waffen = botWaffen(tank);
  let best: ShotPlan = {
    angle: side(450, dir),
    power: 60,
    weaponId: tank.weapon,
    score: -Infinity,
  };
  const bewerte = (angle: number, power: number, w: WeaponDef): void => {
    const a = ((angle % 3600) + 3600) % 3600;
    const pw = clamp(power, 0, 100);
    const score = mitVorliebe(evaluateShot(world, tank, a, pw, w, sicht), w, pers);
    if (score > best.score) best = { angle: a, power: pw, weaponId: w.id, score };
  };

  // 1. grob mit der einfachsten Flugbahn (ein Projektil): Winkel 6° bis 87° zum Gegner hin,
  //    Kraft in Fünferschritten. Die besten Kandidaten merken.
  const basis = WEAPONS[0]!;
  const kandidaten: ShotPlan[] = [];
  for (let a = 60; a <= 870; a += 30) {
    for (const pw of range(15, 100, 5)) {
      const angle = side(a, dir);
      const score = evaluateShot(world, tank, angle, pw, basis, sicht);
      kandidaten.push({ angle, power: pw, weaponId: basis.id, score });
      yield;
    }
  }
  kandidaten.sort((x, y) => y.score - x.score);
  const beste = kandidaten.slice(0, CANDIDATES);
  // ohne Waffen im Vorrat bleibt es beim groben Plan (der Schuss geht dann nicht los)
  if (waffen.length === 0) return beste[0] ? { ...beste[0], weaponId: tank.weapon } : best;
  // 2. jede Waffe aus dem Vorrat an den besten Kandidaten bewerten; Waffen mit fester
  //    Geschwindigkeit (gerade Schüsse) bekommen eine eigene Suche über den Winkel
  for (const w of waffen) {
    if (w.speed > 0) {
      for (let a = 0; a <= 900; a += 15) {
        bewerte(side(a, dir), 50, w);
        yield;
      }
    } else {
      for (const k of beste) {
        bewerte(k.angle, k.power, w);
        yield;
      }
    }
  }
  // 3. fein: um den besten Schuss herum
  const w = WEAPONS[best.weaponId]!;
  const fixedPower = w.speed > 0;
  const a0 = best.angle;
  const p0 = best.power;
  for (let da = -30; da <= 30; da += 6) {
    for (let dp = fixedPower ? 0 : -5; dp <= (fixedPower ? 0 : 5); dp++) {
      bewerte(a0 + da, p0 + dp, w);
      yield;
    }
  }
  const a1 = best.angle;
  const p1 = best.power;
  for (let da = -6; da <= 6; da++) {
    bewerte(a1 + da, p1, w);
    yield;
  }
  // 4. Baumeister: trifft er niemanden, baut er Deckung vor sich
  if (pers === 'baumeister' && best.score <= 0) {
    const deckung = yield* deckungSchritte(world, tankId, dir);
    if (deckung) return deckung;
  }
  return best;
}

/** Schuss mit einer Aufbau-Waffe, dessen Hügel DECKUNG_ABSTAND vor dem Panzer endet, oder null. */
function* deckungSchritte(
  world: World,
  tankId: number,
  dir: number,
): Generator<void, ShotPlan | null> {
  const tank = world.tank(tankId)!;
  if (!chooseTarget(world, tank)) return null;
  const bau = waffenListe(tank)
    .map((p) => WEAPONS[p.id]!)
    .find((w) => w.terrain === 'build' && w.speed === 0);
  if (!bau) return null;
  const zielX = (tank.x >> 8) + dir * (bau.radius + DECKUNG_ABSTAND);
  let best: ShotPlan | null = null;
  let bestAbstand = 40; // weiter daneben ist keine Deckung
  for (let a = 450; a <= 870; a += 30) {
    for (const pw of range(10, 60, 2)) {
      const angle = side(a, dir);
      const p = landePunkt(world, tank, angle, pw, bau);
      yield;
      if (!p) continue;
      const d = Math.abs(p.x - zielX);
      if (d < bestAbstand) {
        bestAbstand = d;
        best = { angle, power: pw, weaponId: bau.id, score: 0 };
      }
    }
  }
  return best;
}

/** Rechnet einen Generator bis zum Ende. */
export function bisZumEnde<T>(g: Generator<void, T>): T {
  for (;;) {
    const r = g.next();
    if (r.done) return r.value;
  }
}

/** Der beste Schuss ohne Zielfehler, auf einmal gerechnet. */
export function planShot(
  world: World,
  tankId: number,
  sicht: Sicht = VOLLE_SICHT,
  pers?: Persoenlichkeit,
): ShotPlan {
  return bisZumEnde(planSchritte(world, tankId, sicht, pers));
}

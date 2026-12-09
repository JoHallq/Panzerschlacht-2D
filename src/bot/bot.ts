/**
 * Bot: probiert über die Simulation viele Winkel-Kraft-Paare und Waffen durch und nimmt das
 * beste. Danach kommt ein Zielfehler je nach Stufe dazu. Vorerst kein Fahren, keine Persönlichkeit.
 *
 * Alles ganzzahlig und mit Zufall aus dem Spielzustand: Gleicher Zustand ergibt denselben Schuss.
 * Das braucht der Determinismus-Test (1.10) und später der Multiplayer.
 */
import { clamp } from '../sim/fixed';
import { MAX_FLIGHT, distanceToTank, fire, impactDamage, stepProjectile } from '../sim/projectile';
import { Rng } from '../sim/rng';
import type { Tank } from '../sim/tank';
import type { Match } from '../sim/turn';
import { WEAPONS, type WeaponDef } from '../sim/weapons';
import type { Input, World } from '../sim/world';

export type BotLevel = 'leicht' | 'mittel' | 'schwer' | 'unmoeglich';
export const BOT_LEVELS: readonly BotLevel[] = ['leicht', 'mittel', 'schwer', 'unmoeglich'];

/** Größter Zielfehler je Stufe in Zehntelgrad: ±8°, ±4°, ±1,5°, fast null. */
export const AIM_ERROR: Record<BotLevel, number> = {
  leicht: 80,
  mittel: 40,
  schwer: 15,
  unmoeglich: 0,
};

export interface ShotPlan {
  angle: number;
  power: number;
  weaponId: number;
  /** Bewertung: erwarteter Schaden am Gegner mal 1000, minus Abstand des nächsten Einschlags. */
  score: number;
}

/** So viele Kandidaten aus der groben Suche werden mit allen Waffen bewertet. */
const CANDIDATES = 4;

/** Eigener Schaden und Teamschaden zählen so viel schlechter als Schaden am Gegner. */
const SELF_PENALTY = 2;

/**
 * Bewertet einen Schuss, ohne die Welt zu verändern: Geschosse fliegen über dem heutigen
 * Gelände, beim Aufschlag zählt der Schaden an jedem Panzer im Radius.
 */
export function evaluateShot(
  world: World,
  tank: Tank,
  angle: number,
  power: number,
  w: WeaponDef,
): number {
  const probe: Tank = { ...tank, angle, power };
  let damage = 0;
  let nearest = 1 << 20;
  for (const p of fire(probe, w)) {
    for (let i = 0; i < MAX_FLIGHT + p.wait; i++) {
      const r = stepProjectile(p, world.terrain, world.tanks, world.wind);
      if (r.kind === 'fly') continue;
      if (r.kind === 'hit') {
        const dmg = impactDamage(p, r.x);
        for (const t of world.tanks) {
          if (t.hp <= 0) continue;
          const d = distanceToTank(t, r.x, r.y);
          if (t.team !== tank.team) {
            if (d < p.radius) damage += Math.min(dmg, t.hp + t.armor);
            nearest = Math.min(nearest, d);
          } else if (d < p.radius) {
            damage -= SELF_PENALTY * dmg;
          }
        }
      }
      break;
    }
  }
  return damage * 1000 - Math.min(nearest, 999);
}

/** Richtung zum nächsten Gegner: 1 rechts, -1 links. */
function towardEnemy(world: World, tank: Tank): number {
  let best = 0;
  let bestDist = Infinity;
  for (const t of world.tanks) {
    if (t.hp <= 0 || t.team === tank.team) continue;
    const d = Math.abs(t.x - tank.x);
    if (d < bestDist) {
      bestDist = d;
      best = t.x >= tank.x ? 1 : -1;
    }
  }
  return best || 1;
}

/** Spiegelt einen Winkel der rechten Hälfte (0 bis 900) auf die Seite dir. */
function side(angle: number, dir: number): number {
  return dir > 0 ? angle : 1800 - angle;
}

/** Der beste Schuss ohne Zielfehler: grobe Suche über alle Waffen, dann fein um den besten. */
export function planShot(world: World, tankId: number): ShotPlan {
  const tank = world.tank(tankId)!;
  const dir = towardEnemy(world, tank);
  let best: ShotPlan = { angle: side(450, dir), power: 60, weaponId: 0, score: -Infinity };
  const consider = (angle: number, power: number, w: WeaponDef): void => {
    const a = ((angle % 3600) + 3600) % 3600;
    const pw = clamp(power, 0, 100);
    const score = evaluateShot(world, tank, a, pw, w);
    if (score > best.score) best = { angle: a, power: pw, weaponId: w.id, score };
  };

  // 1. grob mit der einfachsten Flugbahn (ein Projektil): Winkel 6° bis 87° zum Gegner hin,
  //    Kraft in Fünferschritten. Die besten Kandidaten merken.
  const basis = WEAPONS[0]!;
  const kandidaten: ShotPlan[] = [];
  for (let a = 60; a <= 870; a += 30) {
    for (const pw of range(15, 100, 5)) {
      const angle = side(a, dir);
      kandidaten.push({
        angle,
        power: pw,
        weaponId: basis.id,
        score: evaluateShot(world, tank, angle, pw, basis),
      });
    }
  }
  kandidaten.sort((x, y) => y.score - x.score);
  const beste = kandidaten.slice(0, CANDIDATES);
  best = beste[0] ?? best;
  // 2. jede Waffe an den besten Kandidaten bewerten; Waffen mit fester Geschwindigkeit
  //    (gerade Schüsse) bekommen eine eigene Suche über den Winkel
  for (const w of WEAPONS) {
    if (w.id === basis.id) continue;
    if (w.speed > 0) {
      for (let a = 0; a <= 900; a += 15) consider(side(a, dir), 50, w);
    } else {
      for (const k of beste) consider(k.angle, k.power, w);
    }
  }
  // fein: um den besten Schuss herum
  const w = WEAPONS[best.weaponId]!;
  const fixedPower = w.speed > 0;
  const a0 = best.angle;
  const p0 = best.power;
  for (let da = -30; da <= 30; da += 6) {
    for (let dp = fixedPower ? 0 : -5; dp <= (fixedPower ? 0 : 5); dp++)
      consider(a0 + da, p0 + dp, w);
  }
  const a1 = best.angle;
  const p1 = best.power;
  for (let da = -6; da <= 6; da++) consider(a1 + da, p1, w);
  return best;
}

function range(from: number, to: number, step: number): number[] {
  const out: number[] = [];
  for (let v = from; v <= to; v += step) out.push(v);
  return out;
}

/** Zielfehler je Stufe: zufällig, aber aus dem übergebenen Zufall (deterministisch). */
export function withAimError(plan: ShotPlan, level: BotLevel, rng: Rng): ShotPlan {
  const e = AIM_ERROR[level];
  const delta = e > 0 ? rng.int(-e, e) : 0;
  return { ...plan, angle: (((plan.angle + delta) % 3600) + 3600) % 3600 };
}

/** So lange „denkt“ der Bot, bevor er zielt, und so lange zeigt er sein Ziel, bevor er schießt (Ticks). */
export const THINK_TICKS = 45;
export const AIM_TICKS = 40;

/**
 * Ein Bot-Spieler im Zugablauf: plant zu Beginn des eigenen Zugs, zeigt das Ziel und schießt.
 * Liefert pro Tick seine Eingabe (oder null, wenn er nicht dran ist).
 */
export class BotPlayer {
  private turnKey = -1;
  private ticks = 0;
  private plan: ShotPlan | null = null;

  constructor(
    readonly tankId: number,
    public level: BotLevel,
  ) {}

  input(match: Match): Input | null {
    if (match.phase !== 'plan' || match.current !== this.tankId) {
      this.turnKey = -1;
      return null;
    }
    const w = match.world;
    const key = w.shotsFired * 1000 + match.round;
    if (key !== this.turnKey) {
      this.turnKey = key;
      this.ticks = 0;
      this.plan = null;
    }
    this.ticks++;
    if (this.ticks === THINK_TICKS) {
      const rng = new Rng((w.hash() ^ Math.imul(this.tankId + 1, 0x9e3779b9)) >>> 0);
      this.plan = withAimError(planShot(w, this.tankId), this.level, rng);
    }
    const t = w.tank(this.tankId)!;
    if (!this.plan) return { tankId: this.tankId, move: 0, angle: t.angle, power: t.power };
    return {
      tankId: this.tankId,
      move: 0,
      angle: this.plan.angle,
      power: this.plan.power,
      weaponId: this.plan.weaponId,
      confirm: this.ticks >= THINK_TICKS + AIM_TICKS,
    };
  }
}

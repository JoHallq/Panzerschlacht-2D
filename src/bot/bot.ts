/**
 * Bot: probiert über die Simulation viele Winkel-Kraft-Paare und Waffen durch und nimmt das
 * beste. Danach kommt ein Zielfehler je nach Stufe dazu. Vorerst kein Fahren, keine Persönlichkeit.
 *
 * Alles ganzzahlig und mit Zufall aus dem Spielzustand: Gleicher Zustand ergibt denselben Schuss.
 * Das braucht der Determinismus-Test (1.10) und später der Multiplayer.
 */
import { FP_ONE, clamp } from '../sim/fixed';
import { MAX_FLIGHT, distanceToTank, fire, impactDamage, stepProjectile } from '../sim/projectile';
import { Rng } from '../sim/rng';
import type { Tank } from '../sim/tank';
import type { Match } from '../sim/turn';
import { waffenListe } from '../sim/vorrat';
import { WEAPONS, weapon, type WeaponDef } from '../sim/weapons';
import type { Input, World } from '../sim/world';

export type BotLevel = 'leicht' | 'mittel' | 'schwer' | 'unmoeglich';
export const BOT_LEVELS: readonly BotLevel[] = ['leicht', 'mittel', 'schwer', 'unmoeglich'];

/**
 * Treffsicherheit je Stufe (2.0, nach der Abnahme von Etappe 1):
 * - angle: größter Zielfehler beim Winkel in Zehntelgrad,
 * - power: größter Fehler bei der Kraft,
 * - honest: Chance in Prozent, dass der Bot in diesem Zug ernsthaft zielt (mit Fehler). Sonst
 *   schießt er gezielt knapp daneben; das prüft er über die Simulation. Jeder Zug wird neu
 *   ausgewürfelt, der Bot wird also von Zug zu Zug nicht genauer.
 */
export interface AimSkill {
  angle: number;
  power: number;
  honest: number;
}

export const AIM_SKILL: Record<BotLevel, AimSkill> = {
  leicht: { angle: 80, power: 8, honest: 20 },
  mittel: { angle: 40, power: 2, honest: 80 },
  schwer: { angle: 15, power: 0, honest: 100 },
  unmoeglich: { angle: 0, power: 0, honest: 100 },
};

/** Ein gezielter Fehlschuss landet höchstens so weit (Pixel) vom Gegner, damit er glaubhaft aussieht. */
const MISS_MAX_DISTANCE = 300;
/** So viele Versuche hat die Suche nach einem Fehlschuss. */
const MISS_TRIES = 30;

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
      const r = stepProjectile(p, world.terrain, world.tanks, world.wind, world.objekte);
      if (r.kind === 'fly') continue;
      if (r.kind === 'hit') {
        const dmg = impactDamage(p, r.x);
        for (const t of world.tanks) {
          if (t.hp <= 0) continue;
          const d = distanceToTank(t, r.x, r.y);
          if (world.feinde(tank, t)) {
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

/** So viele Pixel Abstand wiegt ein Lebenspunkt des Gegners bei der Zielwahl. */
const TARGET_HP_WEIGHT = 3;

/**
 * Ziel unter allen Gegnern (2.1): nah und angeschlagen ist besser. Bewertet wird waagerechter
 * Abstand plus TARGET_HP_WEIGHT mal Leben plus Rüstung; der kleinste Wert gewinnt.
 */
export function chooseTarget(world: World, tank: Tank): Tank | undefined {
  let best: Tank | undefined;
  let bestScore = Infinity;
  for (const t of world.tanks) {
    if (t.hp <= 0 || !world.feinde(tank, t)) continue;
    const score = Math.abs(t.x - tank.x) / FP_ONE + TARGET_HP_WEIGHT * (t.hp + t.armor);
    if (score < bestScore) {
      bestScore = score;
      best = t;
    }
  }
  return best;
}

/** Richtung zum gewählten Ziel: 1 rechts, -1 links. */
function towardEnemy(world: World, tank: Tank): number {
  const t = chooseTarget(world, tank);
  return t && t.x < tank.x ? -1 : 1;
}

/** Spiegelt einen Winkel der rechten Hälfte (0 bis 900) auf die Seite dir. */
function side(angle: number, dir: number): number {
  return dir > 0 ? angle : 1800 - angle;
}

/** So viele Waffen bewertet der Bot höchstens pro Zug, damit die Rechenzeit klein bleibt. */
export const BOT_WAFFEN_MAX = 8;

/**
 * Waffen, die der Bot in diesem Zug bewertet (2.8): nur aus seinem Vorrat, je Familie die beste
 * (höchste) Stufe, davon die BOT_WAFFEN_MAX mit dem größten Schadenspotenzial (Schaden mal Anzahl der Projektile, höchstens 4: viele Projektile kosten Rechenzeit).
 */
export function botWaffen(tank: Tank): WeaponDef[] {
  const beste = new Map<string, WeaponDef>();
  for (const { id } of waffenListe(tank)) {
    const w = weapon(id);
    const alt = beste.get(w.familie);
    if (!alt || w.stufe > alt.stufe) beste.set(w.familie, w);
  }
  const potenzial = (w: WeaponDef): number =>
    Math.max(w.damage, w.damageFar ?? 0) * Math.min(w.count, 4);
  return [...beste.values()]
    .sort((a, b) => potenzial(b) - potenzial(a) || a.id - b.id)
    .slice(0, BOT_WAFFEN_MAX);
}

/** Der beste Schuss ohne Zielfehler: grobe Suche über alle Waffen, dann fein um den besten. */
export function planShot(world: World, tankId: number): ShotPlan {
  const tank = world.tank(tankId)!;
  const dir = towardEnemy(world, tank);
  const waffen = botWaffen(tank);
  let best: ShotPlan = {
    angle: side(450, dir),
    power: 60,
    weaponId: tank.weapon,
    score: -Infinity,
  };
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
  // ohne Waffen im Vorrat bleibt es beim groben Plan (der Schuss geht dann nicht los)
  if (waffen.length === 0) return beste[0] ? { ...beste[0], weaponId: tank.weapon } : best;
  // 2. jede Waffe aus dem Vorrat an den besten Kandidaten bewerten; Waffen mit fester
  //    Geschwindigkeit (gerade Schüsse) bekommen eine eigene Suche über den Winkel
  for (const w of waffen) {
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

function wrapAngle(a: number): number {
  return ((a % 3600) + 3600) % 3600;
}

/** Plan mit zufälligem Fehler bis ±angle bei Winkel und ±power bei Kraft. */
function jitter(plan: ShotPlan, angle: number, power: number, rng: Rng): ShotPlan {
  const da = angle > 0 ? rng.int(-angle, angle) : 0;
  const fixedPower = WEAPONS[plan.weaponId]!.speed > 0;
  const dp = power > 0 && !fixedPower ? rng.int(-power, power) : 0;
  return { ...plan, angle: wrapAngle(plan.angle + da), power: clamp(plan.power + dp, 0, 100) };
}

/**
 * Sucht einen Schuss nahe am Plan, der laut Simulation keinen Panzer trifft und höchstens
 * MISS_MAX_DISTANCE vom Gegner landet. Der Fehler wächst mit jedem Versuch. Null, wenn keiner passt.
 */
function nearMiss(
  world: World,
  tank: Tank,
  plan: ShotPlan,
  skill: AimSkill,
  rng: Rng,
): ShotPlan | null {
  const w = WEAPONS[plan.weaponId]!;
  for (let i = 1; i <= MISS_TRIES; i++) {
    const s = jitter(plan, skill.angle + 10 * i, skill.power + i, rng);
    const score = evaluateShot(world, tank, s.angle, s.power, w);
    // kein Schaden an irgendwem: score = -Abstand zum nächsten Gegner
    if (score < 0 && score >= -MISS_MAX_DISTANCE) return s;
  }
  return null;
}

/**
 * Zielfehler je Stufe: zufällig, aber aus dem übergebenen Zufall (deterministisch).
 * Je nach Stufe zielt der Bot ernsthaft (mit Fehler bei Winkel und Kraft) oder schießt gezielt
 * knapp daneben.
 */
export function withAimError(
  world: World,
  tankId: number,
  plan: ShotPlan,
  level: BotLevel,
  rng: Rng,
): ShotPlan {
  const skill = AIM_SKILL[level];
  const honest = skill.honest >= 100 || rng.int(0, 99) < skill.honest;
  if (!honest) {
    const miss = nearMiss(world, world.tank(tankId)!, plan, skill, rng);
    if (miss) return miss;
  }
  return jitter(plan, skill.angle, skill.power, rng);
}

/** So lange „denkt“ der Bot, bevor er zielt, und so lange zeigt er sein Ziel, bevor er schießt (Ticks). */
export const THINK_TICKS = 45;
export const AIM_TICKS = 40;
/** Versatz beim Denken je weiterem Bot, der im selben Zug plant (Ticks). */
export const THINK_STAGGER = 6;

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
    if (!match.isActive(this.tankId)) {
      if (match.phase !== 'plan') this.turnKey = -1;
      return null;
    }
    const w = match.world;
    if (match.turn !== this.turnKey) {
      this.turnKey = match.turn;
      this.ticks = 0;
      this.plan = null;
    }
    this.ticks++;
    // Planen mehrere Bots zugleich („gleichzeitig“), denkt jeder ein paar Ticks später fertig,
    // damit nicht alle Suchen in denselben Frame fallen
    const thinkAt = THINK_TICKS + THINK_STAGGER * Math.max(0, match.active.indexOf(this.tankId));
    if (this.ticks === thinkAt) {
      const rng = new Rng((w.hash() ^ Math.imul(this.tankId + 1, 0x9e3779b9)) >>> 0);
      this.plan = withAimError(w, this.tankId, planShot(w, this.tankId), this.level, rng);
    }
    const t = w.tank(this.tankId)!;
    if (!this.plan) return { tankId: this.tankId, move: 0, angle: t.angle, power: t.power };
    return {
      tankId: this.tankId,
      move: 0,
      angle: this.plan.angle,
      power: this.plan.power,
      weaponId: this.plan.weaponId,
      confirm: this.ticks >= thinkAt + AIM_TICKS,
    };
  }
}

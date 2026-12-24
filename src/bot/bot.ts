/**
 * Bot (2.14): Ablauf eines Zugs: kurz denken, Items einsetzen, einen besseren Platz suchen und
 * hinfahren, dann über die Simulation viele Winkel-Kraft-Paare und Waffen durchprobieren und den
 * besten Schuss nehmen; danach kommt ein Zielfehler je nach Stufe dazu. Die Suche läuft verteilt
 * über mehrere Ticks (SCHRITTE_PRO_TICK durchgerechnete Schüsse pro Tick), damit kein Frame hängt.
 * Jeder Bot hat eine Persönlichkeit (persoenlichkeit.ts).
 *
 * Alles ganzzahlig und mit Zufall aus dem Spielzustand: Gleicher Zustand ergibt denselben Zug.
 * Das braucht der Determinismus-Test (1.10) und später der Multiplayer.
 */
import { clamp } from '../sim/fixed';
import { ITEM_ARTEN } from '../sim/items';
import { Rng } from '../sim/rng';
import { tankCol, type Tank } from '../sim/tank';
import type { Match } from '../sim/turn';
import { WEAPONS } from '../sim/weapons';
import type { Input, World } from '../sim/world';
import { evaluateShot, type Sicht } from './bewertung';
import { fluchtSpalte, gefahrHoehe } from './flucht';
import { persoenlichkeitVon, type Persoenlichkeit } from './persoenlichkeit';
import { bisZumEnde, planSchritte, type ShotPlan } from './plan';
import { platzSchritte, type Platz } from './platz';

export { botWaffen, BOT_WAFFEN_MAX, chooseTarget, evaluateShot } from './bewertung';
export { planShot, type ShotPlan } from './plan';
export type { Persoenlichkeit } from './persoenlichkeit';

export type BotLevel = 'leicht' | 'mittel' | 'schwer' | 'unmoeglich';
export const BOT_LEVELS: readonly BotLevel[] = ['leicht', 'mittel', 'schwer', 'unmoeglich'];

/**
 * Treffsicherheit je Stufe (2.0; am 24.12. für die neuen
 * Radien neu eingestellt, damit jede Stufe so oft trifft wie vorher):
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
  mittel: { angle: 50, power: 7, honest: 70 },
  schwer: { angle: 15, power: 2, honest: 100 },
  unmoeglich: { angle: 0, power: 0, honest: 100 },
};

/**
 * Verhalten je Stufe (2.14, Tabelle im Design-Dokument):
 * - versatz: Plätze (Pixel links/rechts), die er probiert; leer = er fährt nicht,
 * - sicht: ob er x2-/x3-Felder und Kisten einrechnet (Wind rechnen alle über die Simulation),
 * - items: welche Items er einsetzt.
 */
export interface Verhalten {
  versatz: readonly number[];
  sicht: Sicht;
  items: 'keine' | 'reparatur' | 'alle';
}

export const VERHALTEN: Record<BotLevel, Verhalten> = {
  leicht: { versatz: [], sicht: { boost: false, kisten: false }, items: 'keine' },
  mittel: { versatz: [-60, 60], sicht: { boost: false, kisten: false }, items: 'reparatur' },
  schwer: { versatz: [-120, -60, 60, 120], sicht: { boost: true, kisten: true }, items: 'alle' },
  unmoeglich: {
    versatz: [-150, -100, -50, 50, 100, 150],
    sicht: { boost: true, kisten: true },
    items: 'alle',
  },
};

/** Reparatur bei höchstens so viel Prozent Leben, Schild bei höchstens so viel Leben plus Rüstung. */
export const REPARATUR_AB = 50;
export const SCHILD_AB = 60;

/** So viele Items setzt der Bot höchstens pro Zug ein. */
const ITEMS_PRO_ZUG = 2;

/** Ein gezielter Fehlschuss landet höchstens so weit (Pixel) vom Gegner, damit er glaubhaft aussieht. */
const MISS_MAX_DISTANCE = 300;
/** So viele Versuche hat die Suche nach einem Fehlschuss. */
const MISS_TRIES = 30;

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

/** Welches Item der Bot jetzt einsetzt (Index in ITEM_ARTEN), oder -1. */
export function itemWahl(t: Tank, level: BotLevel): number {
  const art = VERHALTEN[level].items;
  if (art === 'keine') return -1;
  const reparatur = ITEM_ARTEN.indexOf('reparatur');
  if ((t.items[reparatur] ?? 0) > 0 && t.hp * 100 <= t.maxHp * REPARATUR_AB) return reparatur;
  const schild = ITEM_ARTEN.indexOf('schild');
  if (art === 'alle' && !t.schild && (t.items[schild] ?? 0) > 0 && t.hp + t.armor <= SCHILD_AB) {
    return schild;
  }
  return -1;
}

/** So lange „denkt“ der Bot, bevor er loslegt, und so lange zeigt er sein Ziel, bevor er schießt (Ticks). */
export const THINK_TICKS = 45;
export const AIM_TICKS = 40;
/** Versatz beim Denken je weiterem Bot, der im selben Zug plant (Ticks). */
export const THINK_STAGGER = 6;
/** So viele Schüsse rechnet der Bot pro Tick durch (Platzwahl und Schussplanung). */
export const SCHRITTE_PRO_TICK = 12;
/** Auf dem Mond fliegt jeder Schuss etwa doppelt so lange: weniger Schüsse pro Tick. */
export const SCHRITTE_MOND = 8;
/**
 * Online rechnet nur der Host die Bots; dort zählt die Zeit statt der Schritte: höchstens so viele
 * Millisekunden pro Tick für alle Bots zusammen (mindestens ein Schritt je Bot), damit sein Bild
 * nicht hängt und die anderen nicht auf ihn warten. Wird die Zugzeit knapp, etwas mehr.
 */
export const BOT_BUDGET_MS = 3;
const BOT_BUDGET_KNAPP_MS = 8;
/** Steht er beim Fahren so viele Ticks auf derselben Spalte, gibt er auf. */
const FEST_TICKS = 20;
/** Reicht die Zugzeit nur noch dafür, rechnet er den Rest auf einmal und schießt. */
const ZEIT_RESERVE = AIM_TICKS + 20;

type Phase =
  | { art: 'denken' }
  | { art: 'platz'; g: Generator<void, Platz> }
  | { art: 'fahren'; spalte: number; fest: number; letzte: number }
  | { art: 'planen'; g: Generator<void, ShotPlan> }
  | { art: 'zielen'; plan: ShotPlan; seit: number };

/**
 * Ein Bot-Spieler im Zugablauf. Liefert pro Tick seine Eingabe (oder null, wenn er nicht dran ist).
 */
export class BotPlayer {
  private turnKey = -1;
  private ticks = 0;
  private phase: Phase = { art: 'denken' };
  private pers: Persoenlichkeit | null = null;
  /** Items, die er in diesem Zug schon eingesetzt hat (höchstens ITEMS_PRO_ZUG). */
  private items = 0;

  constructor(
    readonly tankId: number,
    public level: BotLevel,
  ) {}

  /** Persönlichkeit in diesem Match (fest aus Seed und id). */
  persoenlichkeit(world: World): Persoenlichkeit {
    this.pers ??= persoenlichkeitVon(world.seed, this.tankId);
    return this.pers;
  }

  /** frist: Zeitpunkt (performance.now), bis zu dem er rechnen darf; ohne frist SCHRITTE_PRO_TICK. */
  input(match: Match, frist?: number): Input | null {
    if (!match.isActive(this.tankId)) {
      if (match.phase !== 'plan') this.turnKey = -1;
      return null;
    }
    const w = match.world;
    const t = w.tank(this.tankId)!;
    if (match.turn !== this.turnKey) {
      this.turnKey = match.turn;
      this.ticks = 0;
      this.phase = { art: 'denken' };
      this.items = 0;
    }
    this.ticks++;
    const halt: Input = { tankId: this.tankId, move: 0, angle: t.angle, power: t.power };
    const verhalten = VERHALTEN[this.level];
    const pers = this.persoenlichkeit(w);
    const knapp = match.timer <= ZEIT_RESERVE;
    const ph = this.phase;

    if (ph.art === 'denken') {
      // Planen mehrere Bots zugleich („gleichzeitig“), denkt jeder ein paar Ticks später fertig
      const thinkAt = THINK_TICKS + THINK_STAGGER * Math.max(0, match.active.indexOf(this.tankId));
      if (this.ticks < thinkAt && !knapp) return halt;
      const item = itemWahl(t, this.level);
      if (item >= 0 && this.items < ITEMS_PRO_ZUG) {
        this.items++;
        return { ...halt, item };
      }
      // vor der Lava fliehen alle Stufen, erst danach wird gezielt
      const lava = gefahrHoehe(match);
      const flucht = fluchtSpalte(w, t, lava);
      const versatz = knapp ? [] : verhalten.versatz;
      this.phase =
        flucht !== null
          ? { art: 'fahren', spalte: flucht, fest: 0, letzte: tankCol(t) }
          : {
              art: 'platz',
              g: platzSchritte(w, this.tankId, versatz, verhalten.sicht, pers, lava),
            };
      return halt;
    }
    if (ph.art === 'platz') {
      const platz = this.weiter(ph.g, w, knapp, match.timer, frist);
      if (platz) {
        this.phase =
          platz.spalte === tankCol(t)
            ? { art: 'planen', g: planSchritte(w, this.tankId, verhalten.sicht, pers) }
            : { art: 'fahren', spalte: platz.spalte, fest: 0, letzte: tankCol(t) };
      }
      return halt;
    }
    if (ph.art === 'fahren') {
      const col = tankCol(t);
      // ein Fall auf dem Mond dauert lange und ist kein Festhängen
      const schwebt = w.terrain.mond && t.vy > 0;
      ph.fest = col === ph.letzte && !schwebt ? ph.fest + 1 : 0;
      ph.letzte = col;
      if (col === ph.spalte || ph.fest >= FEST_TICKS || t.fuel <= 0 || knapp) {
        this.phase = { art: 'planen', g: planSchritte(w, this.tankId, verhalten.sicht, pers) };
        return halt;
      }
      return { ...halt, move: ph.spalte > col ? 1 : -1 };
    }
    if (ph.art === 'planen') {
      const plan = this.weiter(ph.g, w, knapp, match.timer, frist);
      if (plan) {
        const rng = new Rng((w.hash() ^ Math.imul(this.tankId + 1, 0x9e3779b9)) >>> 0);
        this.phase = {
          art: 'zielen',
          plan: withAimError(w, this.tankId, plan, this.level, rng),
          seit: this.ticks,
        };
      }
      return halt;
    }
    return {
      tankId: this.tankId,
      move: 0,
      angle: ph.plan.angle,
      power: ph.plan.power,
      weaponId: ph.plan.weaponId,
      confirm: this.ticks >= ph.seit + AIM_TICKS || match.timer <= 2,
    };
  }

  /**
   * Rechnet SCHRITTE_PRO_TICK (Mond: SCHRITTE_MOND) Schritte weiter (oder alles, wenn die Zeit knapp ist). Mit frist
   * (online beim Host) stattdessen bis zur frist, mindestens einen Schritt; erst ganz am Ende der
   * Zugzeit alles auf einmal.
   */
  private weiter<T>(
    g: Generator<void, T>,
    world: World,
    knapp: boolean,
    timer: number,
    frist?: number,
  ): T | null {
    if (frist !== undefined) {
      if (timer <= AIM_TICKS) return bisZumEnde(g);
      const bis = knapp ? frist - BOT_BUDGET_MS + BOT_BUDGET_KNAPP_MS : frist;
      do {
        const r = g.next();
        if (r.done) return r.value;
      } while (performance.now() < bis);
      return null;
    }
    if (knapp) return bisZumEnde(g);
    const schritte = world.terrain.mond ? SCHRITTE_MOND : SCHRITTE_PRO_TICK;
    for (let i = 0; i < schritte; i++) {
      const r = g.next();
      if (r.done) return r.value;
    }
    return null;
  }
}

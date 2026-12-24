/**
 * Panzer in der Simulation: Fahren, Steigung, Fallen, Treibstoff.
 *
 * Einheiten wie überall in sim/: x und y in Festkomma (1/256 Pixel), Winkel in Zehntelgrad.
 * (x, y) ist die Mitte der Kette am Boden („Fuß“). Der Panzer steht auf dem Pixel (px(x), px(y)):
 * Dieses Pixel ist Boden, alles darüber, wo der Panzer ist, ist Luft.
 */
import { addBossToHash, bossAufbau } from './boss';
import type { BossSetup, BossZustand } from './bossTypen';
import { FP_ONE, clamp, fpToInt, toFp } from './fixed';
import type { Hasher } from './hash';
import { slopeAngle } from './fixed';
import { bonusAnwenden } from './techtree';
import type { Terrain } from './terrain';
import type { TankBoni } from './worldTypen';

/** Halbe Breite des Panzers in Pixeln (Panzer ist etwa 29 breit). */
export const TANK_HALF_W = 14;
/** Fahrgeschwindigkeit in Festkomma pro Tick (0,75 px, also 45 px pro Sekunde). */
export const DRIVE_SPEED = 192;
/** Treibstoff pro Zug: so viele Pixel weit kommt man auf ebener Strecke. */
export const FUEL_MAX = toFp(150);
/** Steilster befahrbarer Hang ohne Ketten-Punkte, in Zehntelgrad. */
export const CLIMB_DEFAULT = 450;
/** Über die Breite messen wir die Steigung vor dem Panzer, in Pixeln. */
const SLOPE_RUN = 9;
/** Höchste Stufe, die der Panzer pro Pixel Fahrt hochklettert, in Pixeln (85° sind 11,4). */
const STEP_UP_MAX = 12;
/** So weit sucht die Messung der Steigung nach oben (Pixel je Pixel voraus); mehr als 85° sind messbar. */
const MESS_HOCH = 16;
/** So tief „klebt“ der Panzer beim Bergabfahren am Boden, bevor er fällt, in Pixeln pro Pixel Fahrt. */
const STICK_DOWN_MAX = 6;
/** Schwerkraft beim Fallen, Festkomma pro Tick². */
export const FALL_GRAVITY = 48;
/** Höchste Fallgeschwindigkeit, Festkomma pro Tick. */
const FALL_MAX = toFp(10);

export interface Tank {
  id: number;
  team: number;
  /** Mitte der Kette am Boden, Festkomma. */
  x: number;
  y: number;
  /** Fallgeschwindigkeit nach unten, Festkomma pro Tick; 0, wenn der Panzer steht. */
  vy: number;
  fuel: number;
  /** Steilster befahrbarer Hang in Zehntelgrad; später aus dem Ast Ketten. */
  maxClimb: number;
  /** Treibstoff pro Zug (Festkomma); mit Tech-Tree-Boni mehr als FUEL_MAX. */
  fuelMax: number;
  /** Krit-Chance in Prozent (0 = nie, ohne Tech-Tree) und Krit-Schaden in Prozent (z. B. 150). */
  critChance: number;
  critFaktor: number;
  /** Erreichte Chassis-Spezials (0 bis 3): Chance pro eigenem Zug auf +5 Rüstung / +5 Leben. */
  chassisSpezial: number;
  /** Neigung des Rumpfs in Zehntelgrad, positiv = steigt nach rechts. Nur für die Anzeige. */
  tilt: number;
  /** Zielwinkel in Zehntelgrad (0 bis 3599, 0 = rechts, 900 = oben) und Kraft 0 bis 100. */
  angle: number;
  power: number;
  /** Gewählte Waffe (Index in WEAPONS). */
  weapon: number;
  hp: number;
  maxHp: number;
  /** Rüstung (Schild-Leiste): fängt Schaden vor den Leben ab, höchstens maxArmor. */
  armor: number;
  /** Höchste Rüstung: 40 % der maximalen Leben. */
  maxArmor: number;
  /** Ist der zerstörte Panzer schon explodiert? Danach ist er aus dem Spiel. */
  exploded: boolean;
  /**
   * Vorrat an Einmal-Waffen (2.8): die ids der gezogenen Waffen, aufsteigend, jede Waffe so oft,
   * wie sie noch feuern darf. Verändern nur über sim/vorrat.ts.
   */
  waffen: number[];
  /** „Alle Waffen“: jede Waffe, unbegrenzt oft; der Vorrat bleibt dann leer. */
  unbegrenzt: boolean;
  /** Eigener Waffen-Pool (erlaubte Waffen-ids, aufsteigend); fehlt = alle Waffen. Siehe sim/vorrat.ts. */
  pool?: number[];
  /** Vorrat an Items (2.11), je Item die Anzahl; Reihenfolge siehe ITEM_ARTEN in sim/items.ts. */
  items: number[];
  /** Item Schild: Bis zum nächsten eigenen Zug prallt alles ab und jeder Schaden wird geschluckt. */
  schild: boolean;
  /** Nur bei Boss-Panzern (sim/boss.ts). */
  boss?: BossZustand;
  /** Vereist: im nächsten eigenen Zug nur halber Treibstoff (Boss „frost“). */
  frost?: boolean;
  /** Item Radar: Der nächste Schuss zeigt seine Flugbahn vorab. */
  radar: boolean;
}

/** So viele verschiedene Items gibt es (Schild, Sprung, Reparatur, Radar). */
export const ITEM_ANZAHL = 4;

export function createTank(
  id: number,
  team: number,
  col: number,
  terrain: Terrain,
  hp = 200,
  boni?: TankBoni,
  pool?: number[],
  boss?: BossSetup,
): Tank {
  const t: Tank = {
    id,
    team,
    x: toFp(col) + FP_ONE / 2,
    y: toFp(terrain.surfaceY(col)),
    vy: 0,
    fuel: FUEL_MAX,
    fuelMax: FUEL_MAX,
    critChance: 0,
    critFaktor: 100,
    chassisSpezial: 0,
    maxClimb: CLIMB_DEFAULT,
    tilt: 0,
    angle: 0,
    power: 70,
    weapon: 0,
    hp,
    armor: 0,
    maxArmor: 80,
    maxHp: hp,
    exploded: false,
    // ohne Einstellung darf jeder alles; Match.create zieht den Vorrat (sim/vorrat.ts)
    waffen: [],
    unbegrenzt: true,
    items: Array.from({ length: ITEM_ANZAHL }, () => 0),
    schild: false,
    radar: false,
  };
  if (pool) t.pool = [...pool];
  if (boni) bonusAnwenden(t, boni);
  if (boss) bossAufbau(t, boss);
  updateTilt(t, terrain);
  return t;
}

export function tankCol(t: Tank): number {
  return fpToInt(t.x);
}

export function tankFoot(t: Tank): number {
  return fpToInt(t.y);
}

/** Steht der Panzer auf Boden? */
export function isSupported(t: Tank, terrain: Terrain): boolean {
  return terrain.isSolid(tankCol(t), tankFoot(t));
}

export function isFalling(t: Tank): boolean {
  return t.vy > 0;
}

/** Hangneigung unter dem Panzer für die Anzeige. */
export function updateTilt(t: Tank, terrain: Terrain): void {
  t.tilt = terrain.surfaceSlope(tankCol(t), TANK_HALF_W - 4);
}

/** Treibstoff für einen neuen Zug auffüllen. */
export function refuel(t: Tank): void {
  t.fuel = t.fuelMax;
}

/**
 * Steigung in Fahrtrichtung dir an Spalte col, in Zehntelgrad: positiv = bergauf.
 * Gemessen von der Oberfläche unter dem Panzer bis SLOPE_RUN Pixel voraus.
 */
function uphillAngle(terrain: Terrain, col: number, foot: number, dir: number): number {
  const ahead = clamp(col + dir * SLOPE_RUN, 0, terrain.width - 1);
  const run = Math.abs(ahead - col);
  // Oberkante voraus, gesucht in der Nähe der eigenen Höhe (nicht durch ein Gebirge darüber)
  let y = foot;
  const limit = foot - run * MESS_HOCH;
  while (y > limit && terrain.isSolid(ahead, y - 1)) y--;
  while (!terrain.isSolid(ahead, y) && y < terrain.height) y++;
  const rise = foot - y;
  return rise > 0 ? slopeAngle(run, rise) : 0;
}

/**
 * Ein Tick Fahren. dir: -1 links, 0 stehen, 1 rechts. Verbraucht Treibstoff.
 * Gibt true zurück, wenn sich der Panzer bewegt hat.
 */
export function drive(t: Tank, terrain: Terrain, dir: number): boolean {
  if (dir === 0 || isFalling(t) || t.fuel <= 0 || !isSupported(t, terrain)) return false;
  const step = Math.min(DRIVE_SPEED, t.fuel);
  const minX = toFp(TANK_HALF_W);
  const maxX = toFp(terrain.width - 1 - TANK_HALF_W);
  const targetX = clamp(t.x + dir * step, minX, maxX);
  if (targetX === t.x) return false;

  let col = tankCol(t);
  let foot = tankFoot(t);
  const targetCol = fpToInt(targetX);
  // Spalte für Spalte prüfen (bei 0,75 px pro Tick höchstens eine)
  while (col !== targetCol) {
    const nx = col + dir;
    if (uphillAngle(terrain, col, foot, dir) > t.maxClimb) {
      // zu steil: an der Spaltengrenze stehen bleiben
      t.x = dir > 0 ? toFp(col + 1) - 1 : toFp(col);
      return false;
    }
    let y = foot;
    if (terrain.isSolid(nx, y - 1)) {
      // bergauf: auf die Oberkante steigen
      while (terrain.isSolid(nx, y - 1)) {
        y--;
        if (foot - y > STEP_UP_MAX) {
          t.x = dir > 0 ? toFp(col + 1) - 1 : toFp(col);
          return false;
        }
      }
    } else {
      // bergab: am Boden kleben, solange es nicht zu tief geht; sonst fällt er im nächsten Tick
      while (!terrain.isSolid(nx, y) && y - foot < STICK_DOWN_MAX) y++;
      if (!terrain.isSolid(nx, y)) y = foot;
    }
    col = nx;
    foot = y;
  }
  t.fuel -= Math.abs(targetX - t.x);
  t.x = targetX;
  t.y = toFp(foot);
  updateTilt(t, terrain);
  return true;
}

/**
 * Ein Tick Schwerkraft: Ohne Boden unter sich fällt der Panzer, bis er wieder aufsetzt.
 * Kein Fallschaden. Gibt true zurück, wenn er (noch) fällt oder gerade gelandet ist.
 */
export function applyGravity(t: Tank, terrain: Terrain): boolean {
  if (isSupported(t, terrain)) {
    if (t.vy === 0) return false;
    t.vy = 0;
    updateTilt(t, terrain);
    return true;
  }
  // auf dem Mond fällt er nur halb so schnell
  t.vy = Math.min(FALL_MAX, t.vy + (terrain.mond ? FALL_GRAVITY / 2 : FALL_GRAVITY));
  const col = tankCol(t);
  let foot = tankFoot(t);
  const target = t.y + t.vy;
  // Pixel für Pixel nach unten, damit er nicht durch dünnen Boden fällt
  while (foot < fpToInt(target)) {
    foot++;
    if (terrain.isSolid(col, foot)) {
      t.y = toFp(foot);
      t.vy = 0;
      updateTilt(t, terrain);
      return true;
    }
  }
  t.y = target;
  return true;
}

/**
 * Liegt Erde auf dem Fuß des Panzers (Nachrutschen, aufgeschüttete Erde), wird er sofort auf die
 * neue Oberfläche gesetzt. Verschüttet wird nie. Gibt true zurück, wenn er hochgesetzt wurde.
 */
export function unbury(t: Tank, terrain: Terrain): boolean {
  const col = tankCol(t);
  let foot = tankFoot(t);
  if (!terrain.isSolid(col, foot - 1)) return false;
  // Erde direkt über dem Fuß hängt ohne Höhlen bis zum Boden zusammen: nach oben bis zur Oberkante
  while (foot > 0 && terrain.isSolid(col, foot - 1)) foot--;
  t.y = toFp(foot);
  t.vy = 0;
  updateTilt(t, terrain);
  return true;
}

/** Schaden nehmen: erst die Rüstung, dann die Leben. */
export function takeDamage(t: Tank, damage: number): void {
  const absorbed = Math.min(t.armor, damage);
  t.armor -= absorbed;
  t.hp = Math.max(0, t.hp - (damage - absorbed));
}

export function addTankToHash(t: Tank, h: Hasher): void {
  h.int(t.fuelMax).int(t.critChance).int(t.critFaktor).int(t.chassisSpezial);
  h.int(t.id).int(t.team).int(t.x).int(t.y).int(t.vy).int(t.fuel).int(t.maxClimb);
  h.int(t.tilt).int(t.angle).int(t.power).int(t.hp).int(t.maxHp).bool(t.exploded);
  h.int(t.weapon).int(t.armor).int(t.maxArmor);
  h.ints(t.waffen).bool(t.unbegrenzt).ints(t.items).bool(t.schild).bool(t.radar);
  if (t.pool) h.ints(t.pool);
  addBossToHash(t, h);
}

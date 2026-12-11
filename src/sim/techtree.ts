/**
 * Tech-Tree (4.4): aus den Punkten je Ast (0 bis 25) werden die Boni eines Panzers.
 * Nur ganze Zahlen (Prozent), damit alle Browser dasselbe rechnen.
 *
 * Jeder Ast ist eine Kette: Knoten 0/6, Spezial 1 (2 Punkte), Knoten 0/6, Spezial 2 (2),
 * Knoten 0/6, Spezial 3 (3). Punkte füllen die Kette der Reihe nach; ein Spezial wirkt erst,
 * wenn alle seine Punkte da sind.
 */
import type { Rng } from './rng';
import type { Tank } from './tank';
import type { TankBoni } from './worldTypen';

export type { TankBoni } from './worldTypen';

export const KNOTEN_MAX = 6;
/** Kosten der drei Spezials je Ast. */
export const SPEZIAL_KOSTEN: readonly number[] = [2, 2, 3];
export const AST_MAX = 3 * KNOTEN_MAX + 2 + 2 + 3;
export const PUNKTE_MAX = 3 * AST_MAX;
/** Alle Punkte der Knoten eines Asts. */
export const KNOTEN_SUMME = 3 * KNOTEN_MAX;

export const CLIMB_OHNE = 400;
export const CLIMB_VOLL = 800;
/** Start-Rüstung voll ausgebaut: so viel Prozent der Lebenspunkte. */
export const RUESTUNG_PROZENT = 40;
/** Chassis-Spezials: Chance pro eigenem Zug in Prozent. */
export const CHASSIS_CHANCE = 5;
export const CHASSIS_MENGE = 5;
export const KRIT_BASIS_CHANCE = 2;
/** Krit-Schaden in Prozent: Basis plus Zuschläge der Spezials. */
export const KRIT_BASIS_FAKTOR = 150;
export const KRIT_ZUSCHLAG: readonly number[] = [10, 15, 25];
export const TREIBSTOFF_ZUSCHLAG: readonly number[] = [10, 20, 30];

/** Beschreibung eines Asts nach Punkten: gefüllte Knotenpunkte je Knoten und erreichte Spezials. */
export interface AstStand {
  knoten: [number, number, number];
  spezial: [boolean, boolean, boolean];
}

export function astStand(punkte: number): AstStand {
  const p = Math.min(AST_MAX, Math.max(0, Math.trunc(punkte) || 0));
  const k = (start: number): number => Math.min(KNOTEN_MAX, Math.max(0, p - start));
  const s0 = KNOTEN_MAX + SPEZIAL_KOSTEN[0]!;
  const s1 = s0 + KNOTEN_MAX + SPEZIAL_KOSTEN[1]!;
  const s2 = s1 + KNOTEN_MAX + SPEZIAL_KOSTEN[2]!;
  return {
    knoten: [k(0), k(s0), k(s1)],
    spezial: [p >= s0, p >= s1, p >= s2],
  };
}

function knotenSumme(punkte: number): number {
  const k = astStand(punkte).knoten;
  return k[0] + k[1] + k[2];
}

/** Gültige Punkte (ganze Zahlen 0 bis 25, Summe höchstens 75); sonst undefined. */
export function pruefeTechtree(t: unknown): TankBoni | undefined {
  if (typeof t !== 'object' || t === null) return undefined;
  const r = t as Record<string, unknown>;
  const ok = (v: unknown): v is number =>
    typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= AST_MAX;
  if (!ok(r.chassis) || !ok(r.ketten) || !ok(r.waffe)) return undefined;
  if (r.chassis + r.ketten + r.waffe > PUNKTE_MAX) return undefined;
  return { chassis: r.chassis, ketten: r.ketten, waffe: r.waffe };
}

/** Die Werte, die ein Panzer aus seinen Punkten bekommt. */
export interface BonusWerte {
  /** Rüstung zum Matchstart in Prozent der Lebenspunkte (0 bis 40). */
  ruestungProzent: number;
  /** Anzahl erreichter Chassis-Spezials (0 bis 3). */
  chassisSpezial: number;
  maxClimb: number;
  /** Treibstoff in Prozent von FUEL_MAX (100 bis 130). */
  treibstoffProzent: number;
  critChance: number;
  /** Krit-Schaden in Prozent (150 bis 200). */
  critFaktor: number;
}

export function bonusWerte(b: TankBoni): BonusWerte {
  const chassis = astStand(b.chassis);
  const ketten = astStand(b.ketten);
  const waffe = astStand(b.waffe);
  let treibstoff = 0;
  let krit = 0;
  for (let i = 0; i < 3; i++) {
    if (ketten.spezial[i]) treibstoff = TREIBSTOFF_ZUSCHLAG[i]!;
    if (waffe.spezial[i]) krit += KRIT_ZUSCHLAG[i]!;
  }
  return {
    ruestungProzent: Math.floor((RUESTUNG_PROZENT * knotenSumme(b.chassis)) / KNOTEN_SUMME),
    chassisSpezial: chassis.spezial.filter(Boolean).length,
    maxClimb:
      CLIMB_OHNE + Math.floor(((CLIMB_VOLL - CLIMB_OHNE) * knotenSumme(b.ketten)) / KNOTEN_SUMME),
    treibstoffProzent: 100 + treibstoff,
    critChance: KRIT_BASIS_CHANCE + knotenSumme(b.waffe),
    critFaktor: KRIT_BASIS_FAKTOR + krit,
  };
}

/** Boni auf einen frischen Panzer legen (beim Erzeugen; ohne Zufall). */
/**
 * Keine Punkte: gilt für Bots, ohne Tech-Tree und im Training. Ergibt die Grundwerte, dazu die
 * 2 % Grund-Krit-Chance, die jeder Panzer im Match hat (Entscheidung des Nutzers, 11.12.).
 */
export const KEINE_BONI: Readonly<TankBoni> = { chassis: 0, ketten: 0, waffe: 0 };

export function bonusAnwenden(t: Tank, b: TankBoni): void {
  const w = bonusWerte(b);
  t.maxClimb = w.maxClimb;
  t.fuelMax = Math.floor((t.fuelMax * w.treibstoffProzent) / 100);
  t.fuel = t.fuelMax;
  t.critChance = w.critChance;
  t.critFaktor = w.critFaktor;
  t.chassisSpezial = w.chassisSpezial;
  t.maxArmor = Math.floor((t.maxHp * RUESTUNG_PROZENT) / 100);
  t.armor = Math.floor((t.maxHp * w.ruestungProzent) / 100);
}

/**
 * Zu Beginn eines eigenen Zugs: jedes erreichte Chassis-Spezial hat 5 % Chance (in fester
 * Reihenfolge, je ein Zufallswurf): +5 Rüstung, +5 Leben, +5 Leben und +5 Rüstung.
 * Ohne Spezials wird kein Zufall gezogen.
 */
export function zugBonus(t: Tank, rng: Rng): void {
  for (let i = 0; i < t.chassisSpezial; i++) {
    if (!rng.chance(CHASSIS_CHANCE)) continue;
    if (i !== 1) t.armor = Math.min(t.maxArmor, t.armor + CHASSIS_MENGE);
    if (i !== 0) t.hp = Math.min(t.maxHp, t.hp + CHASSIS_MENGE);
  }
}

/** Krit-Wurf für einen Treffer mit dem Schaden damage: Schaden nach dem Wurf und ob es ein Krit war. */
export function kritWurf(
  schuetze: Tank,
  damage: number,
  rng: Rng,
): { damage: number; krit: boolean } {
  if (schuetze.critChance <= 0 || !rng.chance(schuetze.critChance)) return { damage, krit: false };
  return { damage: Math.floor((damage * schuetze.critFaktor) / 100), krit: true };
}

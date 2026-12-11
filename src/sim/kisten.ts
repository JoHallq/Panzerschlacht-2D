/**
 * Versorgungskisten (Rest von 2.11). Sie liegen in den Map-Objekten (objekte.kisten), gehen damit
 * in Speicherstand und Prüfsumme und werden im Game Creator an- und abgeschaltet.
 *
 * Komplett zufällig, ob, wann und wo: Zu Beginn jeder Runde (auch der ersten) kommt mit
 * KISTE_CHANCE % eine neue Kiste, solange weniger als KISTEN_MAX auf der Map sind. Anders als
 * Bumper, Felder und Portale bleibt eine Kiste, bis sie jemand holt (Wunsch des Nutzers, 11.12.).
 * - 50/50 Boden-Kiste oder Schwebe-Kiste. Die Boden-Kiste fällt oben ins Bild und bleibt liegen, wo
 *   sie aufsetzt; sie fällt nach, wenn der Boden unter ihr weggesprengt wird, und wird von Erde nach
 *   oben geschoben. Die Schwebe-Kiste hängt an einem Propeller fest in der Luft (wie ein x2-Feld).
 * - Holen: Boden-Kiste hinfahren, direkt treffen (das Geschoss schlägt dort auf) oder mit einer
 *   Explosion erreichen. Schwebe-Kiste: ein Geschoss fliegt hindurch (und fliegt weiter) oder eine
 *   Explosion erreicht sie. Es bekommt der Panzer, der hingefahren ist oder geschossen hat. Die
 *   Explosion eines zerstörten Panzers holt keine Kiste.
 * - Inhalt, beim Erscheinen gewürfelt: 2 bis 3 Dinge, je eine Waffe jeder Stufe (1 Schuss),
 *   Rüstung (Schild-Leiste) oder ein Item.
 */
import { FP_ONE, fpToInt, toFp } from './fixed';
import type { Hasher } from './hash';
import { ITEM_ANZAHL, TANK_HALF_W, tankCol, tankFoot, type Tank } from './tank';
import { gibItem, gibWaffe, ziehe } from './vorrat';
import type { World } from './world';

export type KistenArt = 'boden' | 'schwebe';

export type KistenInhalt =
  { art: 'waffe'; id: number } | { art: 'ruestung'; menge: number } | { art: 'item'; id: number };

export interface Kiste {
  id: number;
  art: KistenArt;
  /** Mitte der Unterkante, Festkomma (1/256 Pixel). */
  x: number;
  y: number;
  /** Fallgeschwindigkeit einer liegenden Kiste, Festkomma pro Tick. */
  vy: number;
  inhalt: KistenInhalt[];
}

/** Chance auf eine neue Kiste pro Runde in Prozent, höchstens so viele zugleich (beide Arten). */
export const KISTE_CHANCE = 33;
export const KISTEN_MAX = 2;
/** Halbe Breite und Höhe der Kiste in Pixeln (Treffer- und Zeichenfläche). */
export const KISTE_HALB = 9;
export const KISTE_H = 16;
/** So viel Rüstung bringt ein Rüstungs-Teil (höchstens bis zur maximalen Rüstung). */
export const KISTE_RUESTUNG = 40;
/** Wahrscheinlichkeit der Teile in Prozent: Waffe, Rüstung, sonst Item. */
export const INHALT_WAFFE = 50;
export const INHALT_RUESTUNG = 20;
/** Waagerechter Mindestabstand zu Panzern und anderen Kisten beim Erscheinen, in Pixeln. */
export const KISTE_SPERRE = 60;
/** Boden-Kisten fallen ab dieser Höhe (y in Pixeln) ins Bild. */
const FALL_START = { min: 20, max: 80 } as const;
/** Schwebe-Kisten hängen in dieser Höhe (y in Pixeln) und mindestens so weit über dem Boden. */
export const SCHWEBE_HOEHE = { min: 160, max: 380 } as const;
const SCHWEBE_LUFT = 110;
const RAND = 30;
const VERSUCHE = 30;
const FALL = 48;
const FALL_MAX = toFp(6);
/** So weit schiebt Erde eine verschüttete Kiste höchstens nach oben, in Pixeln pro Tick. */
const SCHIEBEN = 24;

function wuerfleInhalt(w: World): KistenInhalt[] {
  const n = w.rng.int(2, 3);
  const inhalt: KistenInhalt[] = [];
  for (let i = 0; i < n; i++) {
    const wurf = w.rng.below(100);
    if (wurf < INHALT_WAFFE) inhalt.push({ art: 'waffe', id: ziehe(w.rng) });
    else if (wurf < INHALT_WAFFE + INHALT_RUESTUNG) {
      inhalt.push({ art: 'ruestung', menge: KISTE_RUESTUNG });
    } else inhalt.push({ art: 'item', id: w.rng.below(ITEM_ANZAHL) });
  }
  return inhalt;
}

/** Neue Runde: vielleicht eine neue Kiste (die alten bleiben liegen). */
export function kistenNeueRunde(w: World): void {
  const o = w.objekte;
  if (!o.optionen.kisten || o.kisten.length >= KISTEN_MAX) return;
  if (w.rng.below(100) >= KISTE_CHANCE) return;
  const art: KistenArt = w.rng.below(2) === 0 ? 'boden' : 'schwebe';
  const t = w.terrain;
  for (let v = 0; v < VERSUCHE; v++) {
    const x = w.rng.int(RAND, t.width - 1 - RAND);
    const frei = (c: number): boolean => Math.abs(c - x) >= KISTE_SPERRE;
    if (!w.tanks.every((k) => k.hp <= 0 || frei(tankCol(k)))) continue;
    if (!o.kisten.every((k) => frei(fpToInt(k.x)))) continue;
    const boden = t.surfaceY(x);
    if (boden >= t.height) continue;
    const y =
      art === 'boden'
        ? w.rng.int(FALL_START.min, FALL_START.max)
        : w.rng.int(SCHWEBE_HOEHE.min, SCHWEBE_HOEHE.max);
    if (art === 'schwebe' && y > boden - SCHWEBE_LUFT) continue;
    if (art === 'boden' && y >= boden) continue;
    o.kisten.push({
      id: o.naechsteId++,
      art,
      x: toFp(x) + FP_ONE / 2,
      y: toFp(y),
      vy: 0,
      inhalt: wuerfleInhalt(w),
    });
    return;
  }
}

/** Liegt das Pixel (x, y) in der Kiste? */
export function inKiste(k: Kiste, x: number, y: number): boolean {
  const kx = fpToInt(k.x);
  const ky = fpToInt(k.y);
  return Math.abs(x - kx) <= KISTE_HALB && y < ky && y >= ky - KISTE_H;
}

/** Kürzester Abstand vom Punkt (x, y) zur Kiste, in ganzen Pixeln (zum Quadrat). */
function abstandQuadrat(k: Kiste, x: number, y: number): number {
  const kx = fpToInt(k.x);
  const ky = fpToInt(k.y);
  const dx = Math.max(kx - KISTE_HALB - x, 0, x - (kx + KISTE_HALB));
  const dy = Math.max(ky - KISTE_H - y, 0, y - (ky - 1));
  return dx * dx + dy * dy;
}

/** Der Panzer t bekommt den Inhalt der Kiste, die Kiste verschwindet. */
function oeffne(w: World, k: Kiste, t: Tank): void {
  for (const teil of k.inhalt) {
    if (teil.art === 'waffe') {
      if (!t.unbegrenzt) gibWaffe(t, teil.id);
    } else if (teil.art === 'item') gibItem(t, teil.id);
    else t.armor = Math.min(t.maxArmor, t.armor + teil.menge);
  }
  w.objekte.kisten = w.objekte.kisten.filter((z) => z !== k);
  w.observer?.kiste?.(t.id, k.inhalt);
}

/** Ein Geschoss von shooter ist durch die Schwebe-Kiste id geflogen: er bekommt sie (falls noch da). */
export function kisteDurchflogen(w: World, id: number, shooter: number): void {
  const k = w.objekte.kisten.find((z) => z.id === id);
  const t = w.tank(shooter);
  if (k && t) oeffne(w, k, t);
}

/** Explosion bei (x, y) mit Radius r: Wer geschossen hat, bekommt jede Kiste, die sie erreicht. */
export function kistenExplosion(w: World, x: number, y: number, r: number, shooter: number): void {
  const t = w.tank(shooter);
  if (!t) return;
  for (const k of [...w.objekte.kisten]) if (abstandQuadrat(k, x, y) <= r * r) oeffne(w, k, t);
}

/** Ein Tick: Boden-Kisten fallen (nach), Panzer holen sie ab. Schwebe-Kisten bleiben, wo sie sind. */
export function kistenSchritt(w: World): void {
  const t = w.terrain;
  const bleiben: Kiste[] = [];
  for (const k of w.objekte.kisten) {
    if (k.art === 'schwebe') {
      bleiben.push(k);
      continue;
    }
    if (!t.isSolid(fpToInt(k.x), fpToInt(k.y))) {
      k.vy = Math.min(FALL_MAX, k.vy + FALL);
      k.y += k.vy;
    } else k.vy = 0;
    const col = fpToInt(k.x);
    if (col < 0 || col >= t.width || fpToInt(k.y) >= t.height) continue;
    // aufsetzen: Unterkante auf die Oberfläche, verschüttet nach oben schieben
    let foot = fpToInt(k.y);
    if (t.isSolid(col, foot) || t.isSolid(col, foot - 1)) {
      let n = 0;
      while (n < SCHIEBEN && t.isSolid(col, foot - 1)) {
        foot--;
        n++;
      }
      if (n > 0 || k.vy > 0) k.y = toFp(foot);
      k.vy = 0;
    }
    bleiben.push(k);
  }
  w.objekte.kisten = bleiben;
  for (const p of w.tanks) {
    if (p.hp <= 0) continue;
    const c = tankCol(p);
    const f = tankFoot(p);
    for (const k of [...w.objekte.kisten]) {
      if (k.art !== 'boden') continue;
      const kx = fpToInt(k.x);
      const ky = fpToInt(k.y);
      const nah = Math.abs(c - kx) <= TANK_HALF_W + KISTE_HALB;
      if (nah && f > ky - KISTE_H && f - 15 < ky) oeffne(w, k, p);
    }
  }
}

export function kopiereKiste(k: Kiste): Kiste {
  return { ...k, inhalt: k.inhalt.map((i) => ({ ...i })) };
}

export function addKistenToHash(kisten: readonly Kiste[], h: Hasher): void {
  h.int(kisten.length);
  for (const k of kisten) {
    h.int(k.id).string(k.art).int(k.x).int(k.y).int(k.vy).int(k.inhalt.length);
    for (const i of k.inhalt) h.string(i.art).int(i.art === 'ruestung' ? i.menge : i.id);
  }
}

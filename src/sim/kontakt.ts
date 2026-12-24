/**
 * Geschosse sind Kreise: Hier steht, wann der Kreis Boden, Panzer oder Kiste berührt und an
 * welchem Pixel. Mit Radius 0 ist alles wie bei einem Punkt.
 * Berührt wird nur, was vor dem Geschoss liegt: Wer sich entfernt (nach Abprallen, Hüpfen oder
 * Aufteilen), löst nicht gleich wieder aus.
 */
import { clamp } from './fixed';
import { KISTE_H, KISTE_HALB, type Kiste } from './kisten';
import type { Projectile } from './projectile';
import { tankCol, tankFoot, type Tank } from './tank';
import type { Terrain } from './terrain';
import { HITBOX_H, HITBOX_HALF_W } from './treffer';
import { WEAPONS } from './weapons';
import { GROESSEN, geschossBild, type Groesse } from './weapons/geschosse';

export interface Punkt {
  x: number;
  y: number;
}

/** Zustand: Um so viele Größenklassen ist ein Teil kleiner als das Geschoss, aus dem es kommt. */
export const TEIL = 'geschoss.teil';
/** Um so viele Pixel wächst der Kreis pro Tick nach dem Start, damit er nicht an der Mündung zündet. */
const WACHSEN = 2;

const KLASSEN: readonly Groesse[] = ['winzig', 'klein', 'mittel', 'gross', 'riesig'];
const KLASSE_DER_WAFFE = WEAPONS.map((w) => KLASSEN.indexOf(geschossBild(w).groesse));

/** Voller Radius des Kreises in Pixeln: Größe der Waffe, Teile je Aufteilung eine Klasse kleiner. */
export function vollerRadius(p: Projectile): number {
  const k = (KLASSE_DER_WAFFE[p.weapon] ?? 0) - (p.st[TEIL] ?? 0);
  return GROESSEN[KLASSEN[Math.max(0, k)]!];
}

/** Radius im Moment: Das Geschoss startet als Punkt und ist nach wenigen Ticks voll da. */
export function kontaktRadius(p: Projectile): number {
  return Math.min(vollerRadius(p), p.age * WACHSEN);
}

/** Acht Punkte auf dem Umfang, je Radius (ganzzahlig: 7/10 für die Schrägen), unten zuerst. */
const UMFANG: readonly (readonly (readonly [number, number])[])[] = Array.from(
  { length: Math.max(...Object.values(GROESSEN)) + 1 },
  (_, r) => {
    const s = Math.floor((r * 7) / 10);
    return [
      [0, r],
      [s, s],
      [-s, s],
      [r, 0],
      [-r, 0],
      [s, -s],
      [-s, -s],
      [0, -r],
    ] as const;
  },
);

/** Die Umfangspunkte, die in Flugrichtung vorn liegen. */
export function umfangVorn(
  r: number,
  vx: number,
  vy: number,
): readonly (readonly [number, number])[] {
  if (r <= 0) return [];
  return UMFANG[r]!.filter(([ox, oy]) => ox * vx + oy * vy > 0);
}

/** Erstes feste Pixel, das der Kreis um (x, y) berührt. */
export function bodenKontakt(
  t: Terrain,
  x: number,
  y: number,
  vorn: readonly (readonly [number, number])[],
): Punkt | undefined {
  if (t.isSolid(x, y)) return { x, y };
  for (const [ox, oy] of vorn) {
    const px = x + ox;
    // außerhalb der Karte zählt nur die Mitte: dort steht die Abprallwand
    if (px < 0 || px >= t.width) continue;
    if (t.isSolid(px, y + oy)) return { x: px, y: y + oy };
  }
  return undefined;
}

/** Berührt der Kreis um (x, y) die Trefferfläche des Panzers, egal in welche Richtung er fliegt? */
export function beruehrtPanzer(t: Tank, x: number, y: number, r: number): Punkt | undefined {
  const col = tankCol(t);
  const foot = tankFoot(t);
  const kx = clamp(x, col - HITBOX_HALF_W, col + HITBOX_HALF_W);
  const ky = clamp(y, foot - HITBOX_H, foot - 1);
  return (kx - x) ** 2 + (ky - y) ** 2 <= r * r ? { x: kx, y: ky } : undefined;
}

/** Wie beruehrtPanzer, aber nicht, wenn sich das Geschoss vom Panzer entfernt. */
export function panzerKontakt(
  t: Tank,
  x: number,
  y: number,
  r: number,
  vx: number,
  vy: number,
): Punkt | undefined {
  const k = beruehrtPanzer(t, x, y, r);
  return k && (k.x - x) * vx + (k.y - y) * vy >= 0 ? k : undefined;
}

/** Berührt der Kreis um (x, y) die Kiste? */
export function kistenKontakt(k: Kiste, x: number, y: number, r: number): Punkt | undefined {
  const col = k.x >> 8;
  const fuss = k.y >> 8;
  const kx = clamp(x, col - KISTE_HALB, col + KISTE_HALB);
  const ky = clamp(y, fuss - KISTE_H, fuss - 1);
  return (kx - x) ** 2 + (ky - y) ** 2 <= r * r ? { x: kx, y: ky } : undefined;
}

/** Freier Punkt direkt über dem Dach des Panzers, den das Geschoss bei (x, y) getroffen hat. */
export function ueberPanzer(tanks: readonly Tank[], x: number, y: number): Punkt {
  const t = tanks.find((k) => k.hp > 0 && beruehrtPanzer(k, x, y, 0));
  return { x, y: t ? tankFoot(t) - HITBOX_H - 1 : y };
}

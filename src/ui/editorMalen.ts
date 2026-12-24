/**
 * Die Werkzeuge des Map-Editors als reine Funktionen auf dem Höhenprofil (sim/mapProfil.ts).
 */
import { PROFIL_PUNKTE, PROFIL_SCHRITT, PROFIL_TIEF, begrenzeHoehe } from '../sim/mapProfil';

export type Werkzeug = 'frei' | 'linie' | 'glaetten';
export const WERKZEUGE: readonly Werkzeug[] = ['frei', 'linie', 'glaetten'];

export interface Punkt {
  x: number;
  y: number;
}

/** Höhe der leeren Map (flache Ebene). */
export const EBENE_Y = 600;
/** Liegen Anfang und Ende einer Linie fast gleich hoch, wird sie waagerecht. */
export const EBEN_FANG = 6;
/** So viele Stützpunkte links und rechts vom Zeiger glättet der Pinsel. */
const GLAETTEN_RADIUS = 4;

export function ebene(): number[] {
  return new Array<number>(PROFIL_PUNKTE).fill(EBENE_Y);
}

function punktBei(x: number): number {
  return Math.min(PROFIL_PUNKTE - 1, Math.max(0, Math.round(x / PROFIL_SCHRITT)));
}

/**
 * Legt die Oberfläche entlang der Strecke a–b: Alle Stützpunkte dazwischen bekommen die Höhe der
 * Strecke, so bleibt auch bei schnellen Bewegungen keine Lücke.
 */
export function maleStrecke(profil: number[], a: Punkt, b: Punkt): void {
  const [links, rechts] = a.x <= b.x ? [a, b] : [b, a];
  const breite = rechts.x - links.x;
  for (let i = punktBei(links.x); i <= punktBei(rechts.x); i++) {
    const x = Math.min(rechts.x, Math.max(links.x, i * PROFIL_SCHRITT));
    // bei senkrechtem Strich gilt der Zeiger (b)
    const y = breite === 0 ? b.y : links.y + ((rechts.y - links.y) * (x - links.x)) / breite;
    profil[i] = begrenzeHoehe(Math.min(PROFIL_TIEF, y));
  }
}

/** Gerade Strecke vom Druckpunkt a zum Punkt b (LINIE). */
export function maleLinie(profil: number[], a: Punkt, b: Punkt): void {
  maleStrecke(profil, a, Math.abs(b.y - a.y) <= EBEN_FANG ? { x: b.x, y: a.y } : b);
}

/** Zieht die Höhen um x zum Mittel ihrer Nachbarn. */
export function glaette(profil: number[], x: number): void {
  const mitte = punktBei(x);
  const alt = profil.slice();
  const bei = (i: number): number => alt[Math.min(PROFIL_PUNKTE - 1, Math.max(0, i))]!;
  for (let i = mitte - GLAETTEN_RADIUS; i <= mitte + GLAETTEN_RADIUS; i++) {
    if (i < 0 || i >= PROFIL_PUNKTE) continue;
    profil[i] = begrenzeHoehe(Math.min(PROFIL_TIEF, (bei(i - 1) + 2 * bei(i) + bei(i + 1)) / 4));
  }
}

/**
 * Panzer-Level aus Panzer-XP (Etappe 4.2). Level 1 startet bei 0 XP. Der Aufstieg von Level L
 * kostet 100 × (aufgerundet L / 3) XP: Level 1 bis 3 je 100, 4 bis 6 je 200, 7 bis 9 je 300 und so
 * weiter. Jeder Aufstieg gibt 1 Prestige-Punkt für den Tech-Tree; nach 75 Aufstiegen (97.500 XP,
 * Level 76) sind alle 75 Punkte da. Die Tabelle im Design-Dokument stimmt damit genau überein.
 */
import type { Profil } from './profil';

/** Mehr Prestige-Punkte gibt es nicht (3 Äste zu je 25). */
export const PRESTIGE_MAX = 75;

/** XP, die der Aufstieg von Level `level` auf level + 1 kostet. */
export function xpAufstieg(level: number): number {
  return 100 * (Math.floor((Math.max(1, level) - 1) / 3) + 1);
}

/** Gesamt-XP, ab denen man Level `level` erreicht (Level 1 = 0). */
export function xpFuerLevel(level: number): number {
  let summe = 0;
  for (let l = 1; l < level; l++) summe += xpAufstieg(l);
  return summe;
}

/** Level bei der gegebenen Gesamt-XP. */
export function levelVon(xp: number): number {
  let level = 1;
  let rest = Math.max(0, Math.trunc(xp));
  while (rest >= xpAufstieg(level)) {
    rest -= xpAufstieg(level);
    level++;
  }
  return level;
}

/** Noch fehlende XP bis zum nächsten Level. */
export function xpBisNaechstes(xp: number): number {
  const level = levelVon(xp);
  return xpFuerLevel(level + 1) - Math.max(0, Math.trunc(xp));
}

/** Fortschritt im aktuellen Level als Bruch 0 bis unter 1 (für die XP-Leiste). */
export function levelAnteil(xp: number): number {
  const level = levelVon(xp);
  return (Math.trunc(xp) - xpFuerLevel(level)) / xpAufstieg(level);
}

/** Prestige-Punkte, die das Profil insgesamt verdient hat: 1 je Aufstieg, höchstens 75. */
export function prestigePunkte(profil: Pick<Profil, 'xp'>): number {
  return Math.min(PRESTIGE_MAX, levelVon(profil.xp) - 1);
}

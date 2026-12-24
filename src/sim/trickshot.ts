/**
 * Trickshots erkennen (4.7). Reine Beobachter-Information: nichts davon verändert die Simulation,
 * und die Merker gehen NICHT in die Prüfsumme.
 *
 * Merker: Das Geschoss trägt ein optionales Bitfeld `trick` (Abpraller, Portal). Es wird nur
 * gesetzt, nie gelesen, um etwas zu berechnen, und nicht gehasht. Es steht im Speicherstand (die
 * Geschosse werden dort als Ganzes kopiert), ein geladenes Match mitten im Flug kennt es also.
 * Teile, die aus einem Geschoss entstehen, erben es nicht (lieber einen Trickshot verpassen als
 * einen erfinden). Das x2-/x3-Feld braucht keinen eigenen Merker: Es steht schon im gehashten
 * `boost` (> 1) und wird von Teilen geerbt. Weite folgt aus dem gehashten `startX`.
 *
 * Arten: abpraller (Randwand, Bumper oder Schild; Abpraller am Boden zählen nicht, sie sind das
 * normale Verhalten der Hüpfer-Waffen), feld (durch ein x2-/x3-Feld), portal, kombi (Feld und
 * Portal zusammen, ersetzt die beiden), weit (mindestens WEIT_AB Pixel waagerecht vom Abschuss;
 * nicht nach einem Portal, das springt), luft (der getroffene Panzer fällt oder springt).
 */
import type { Projectile } from './projectile';
import type { Tank } from './tank';
import type { Cause, WorldObserver } from './worldTypen';

export type TrickArt = 'abpraller' | 'feld' | 'portal' | 'kombi' | 'weit' | 'luft';

export const TRICK_ABPRALL = 1;
export const TRICK_PORTAL = 2;
/** Waagerechte Flugweite in Pixeln, ab der ein Treffer ein Weitschuss ist. */
export const WEIT_AB = 1000;

export function markiere(p: Projectile, bit: number): void {
  p.trick = (p.trick ?? 0) | bit;
}

/** Die Trickshot-Arten des Treffers von p bei Spalte x auf den Panzer ziel (leer = keiner). */
export function trickArten(p: Projectile, ziel: Tank, x: number): TrickArt[] {
  const merker = p.trick ?? 0;
  const arten: TrickArt[] = [];
  if (merker & TRICK_ABPRALL) arten.push('abpraller');
  const feld = p.boost > 1;
  const portal = (merker & TRICK_PORTAL) !== 0;
  if (feld && portal) arten.push('kombi');
  else if (feld) arten.push('feld');
  else if (portal) arten.push('portal');
  if (!portal && Math.abs(x - p.startX) >= WEIT_AB) arten.push('weit');
  if (ziel.vy !== 0) arten.push('luft');
  return arten;
}

/** Aufschlag, dessen Treffer gerade ausgewertet werden (World.impact). */
export interface TrefferKontext {
  p: Projectile;
  x: number;
  /** Panzer, für die schon ein Trickshot gemeldet ist (einmal pro Geschoss und Gegner). */
  gemeldet: Set<number>;
}

/** Meldet dem Beobachter einen Trickshot, wenn der Treffer von cause auf t einer ist. */
export function meldeTrickshot(
  k: TrefferKontext | null,
  obs: WorldObserver | null,
  cause: Cause,
  t: Tank,
  loss: number,
  gegner: boolean,
): void {
  if (!k || !obs?.trickshot || loss <= 0 || !gegner) return;
  if (!('shooter' in cause) || cause.shooter !== k.p.owner || k.gemeldet.has(t.id)) return;
  const arten = trickArten(k.p, t, k.x);
  if (arten.length === 0) return;
  k.gemeldet.add(t.id);
  obs.trickshot(cause.shooter, arten, t, loss);
}

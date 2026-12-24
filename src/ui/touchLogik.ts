/** Reine Rechnungen der Touch-Steuerung: relatives Zielen, Halten eines Knopfs, Wischen, Tippen. */
import { WINKEL_SCHRITT } from '../render/aim';
import type { Punkt } from './zeiger';

/** Toleranz um den Finger für Knöpfe, in CSS-Pixeln. */
export const FINGER_PX = 22;
/** Ab diesem Weg (CSS-Pixel) ist es kein Tippen mehr. */
export const TIPP_PX = 14;
/** Ab diesem Weg (CSS-Pixel) verstellt das relative Ziehen das Ziel. */
export const ZIEH_PX = 6;
/** Langer Druck (entspricht dem Rechtsklick). */
export const LANGDRUCK_MS = 500;
/** Gehaltener Fein-Knopf: erster Schritt sofort, nach der Pause läuft er. */
export const HALTE_PAUSE_MS = 350;
export const HALTE_TAKT_MS = 60;
/** Nach so vielen Schritten wird der Winkel von 0,5° auf 1° je Schritt schneller. */
export const SCHNELL_AB = 10;
/** Wischweg (CSS-Pixel) je Zeile des Waffen-Rasters und für eine Seite in der Forschung. */
export const WISCH_ZEILE_PX = 24;
export const WISCH_SEITE_PX = 40;

/** Wie viele Schritte ein seit dauerMs gehaltener Knopf insgesamt gemacht haben soll. */
export function halteSchritte(dauerMs: number): number {
  if (dauerMs < HALTE_PAUSE_MS) return 1;
  return 2 + Math.floor((dauerMs - HALTE_PAUSE_MS) / HALTE_TAKT_MS);
}

/** Weite des n-ten Winkelschritts (ab 1) in Grad. */
export function winkelSchritt(n: number): number {
  return n <= SCHNELL_AB ? WINKEL_SCHRITT : 1;
}

/**
 * Relatives Zielen: der Zielpunkt wandert um denselben Weg wie der Finger, bleibt aber im Kreis mit
 * dem Radius (sonst müsste man nach dem Anschlag den ganzen Überschuss zurückziehen).
 */
export function zielVerschieben(p: Punkt, weg: Punkt, mitte: Punkt, radius: number): Punkt {
  const x = p.x + weg.x - mitte.x;
  const y = p.y + weg.y - mitte.y;
  const l = Math.hypot(x, y);
  const k = l > radius ? radius / l : 1;
  return { x: mitte.x + x * k, y: mitte.y + y * k };
}

/** Der Zielpunkt zu Winkel (Grad) und Kraft (Prozent). */
export function zielPunkt(mitte: Punkt, winkel: number, kraft: number, radius: number): Punkt {
  const a = (winkel * Math.PI) / 180;
  const l = (radius * kraft) / 100;
  return { x: mitte.x + Math.cos(a) * l, y: mitte.y - Math.sin(a) * l };
}

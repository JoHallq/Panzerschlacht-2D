/**
 * Zeiger-Verwaltung (reine Logik): je pointerId ein „Griff“, der weiß, was dieser Finger (oder die
 * Maus) gerade tut. So hält ein Finger den Fahrknopf, während ein zweiter zielt. Wer etwas ziehen
 * will, liefert nur bewegt/los/abbruch. Alle Punkte in Welteinheiten.
 */
import type { Feld } from '../render/panelLayout';

export interface Punkt {
  x: number;
  y: number;
}

export interface Griff {
  bewegt?(w: Punkt): void;
  /** Normal losgelassen. */
  los?(w: Punkt): void;
  /** Abgebrochen (pointercancel, Fenster verlassen, Bildschirmwechsel): nichts auslösen. */
  abbruch?(): void;
  /** Je Bild, mit der Haltedauer in Millisekunden. */
  takt?(dauerMs: number): void;
  /** Kennung eines gehaltenen Knopfs (für das Zeichnen). */
  knopf?: string;
}

export class Zeiger {
  private readonly griffe = new Map<number, { griff: Griff; start: number }>();

  nimm(id: number, griff: Griff, jetzt: number): void {
    this.brichAb(id);
    this.griffe.set(id, { griff, start: jetzt });
  }
  bewege(id: number, w: Punkt): void {
    this.griffe.get(id)?.griff.bewegt?.(w);
  }
  hebe(id: number, w: Punkt): void {
    const g = this.griffe.get(id);
    if (!g) return;
    this.griffe.delete(id);
    g.griff.los?.(w);
  }
  brichAb(id: number): void {
    const g = this.griffe.get(id);
    if (!g) return;
    this.griffe.delete(id);
    g.griff.abbruch?.();
  }
  brichAlleAb(): void {
    for (const id of [...this.griffe.keys()]) this.brichAb(id);
  }
  takt(jetzt: number): void {
    for (const g of [...this.griffe.values()]) g.griff.takt?.(jetzt - g.start);
  }
  /** Wird der Knopf gerade von einem Finger gehalten? */
  haelt(knopf: string): boolean {
    return [...this.griffe.values()].some((g) => g.griff.knopf === knopf);
  }
}

/** Abstand eines Punktes zu einem Rechteck (0 = darin). */
export function abstand(f: Feld, x: number, y: number): number {
  const dx = Math.max(f.x - x, 0, x - f.x - f.b);
  const dy = Math.max(f.y - y, 0, y - f.y - f.h);
  return Math.hypot(dx, dy);
}

/**
 * Der Knopf unter dem Finger: ein direkter Treffer hat Vorrang, sonst der nächste im Umkreis von
 * radius. Bei radius 0 (Maus) zählt nur der direkte Treffer.
 */
export function naechsterKnopf<T extends { feld: Feld }>(
  knoepfe: readonly T[],
  x: number,
  y: number,
  radius: number,
): T | null {
  let bester: T | null = null;
  let weite = Infinity;
  for (const k of knoepfe) {
    const d = abstand(k.feld, x, y);
    if (d === 0) return k;
    if (d <= radius && d < weite) {
      bester = k;
      weite = d;
    }
  }
  return bester;
}

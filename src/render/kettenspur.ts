/**
 * Kettenspur (Garage, 4.5): Marken am Boden hinter einem fahrenden Panzer, die kurz liegen bleiben
 * und verblassen. Reine Anzeige: Die Marken entstehen aus den gezeichneten Panzerpositionen, die
 * Simulation weiß nichts davon.
 */
import type { PanzerAnsicht } from './tank';

/** Abstand der Marken entlang der Fahrt, in Pixeln. */
export const MARKEN_ABSTAND = 5;
/** So lange (ms) bleibt eine Marke liegen, bis sie ganz verblasst ist. */
export const SPUR_DAUER = 3500;
const MARKEN_MAX = 240;
/** Mehr als so viele Pixel Sprung in einem Bild: Teleport oder Sprung, keine Spur. */
const SPRUNG_WEIT = 40;
const SPUR_FARBE = '16, 10, 26';

interface Marke {
  x: number;
  y: number;
  neigung: number;
  spur: number;
  /** Zeit der Marke in ms. */
  t: number;
  /** Abwechselnd 0 und 1 (für den Zickzack). */
  paar: number;
}

/** Eine einzelne Marke des Musters spur (1 Striche, 2 Punkte, 3 Zickzack; 0 = keine). */
export function zeichneMarke(
  c: CanvasRenderingContext2D,
  spur: number,
  x: number,
  y: number,
  neigung: number,
  alpha: number,
  paar = 0,
): void {
  if (spur <= 0 || alpha <= 0) return;
  c.save();
  c.translate(x, y);
  c.rotate(neigung);
  c.strokeStyle = `rgba(${SPUR_FARBE}, ${alpha})`;
  c.fillStyle = c.strokeStyle;
  c.lineWidth = 1.7;
  c.lineCap = 'butt';
  c.beginPath();
  if (spur === 1) {
    c.moveTo(0, -1.5);
    c.lineTo(0, 3.5);
    c.stroke();
  } else if (spur === 2) {
    c.arc(0, 1.2, 1.7, 0, Math.PI * 2);
    c.fill();
  } else {
    c.moveTo(-2.6, paar ? 3.5 : -1);
    c.lineTo(0, paar ? -1 : 3.5);
    c.lineTo(2.6, paar ? 3.5 : -1);
    c.stroke();
  }
  c.restore();
}

export class Kettenspur {
  private marken: Marke[] = [];
  /** Letzte Stelle, an der je Panzer eine Marke gesetzt wurde. */
  private readonly anker = new Map<number, { x: number; y: number; paar: number }>();

  /** Alles vergessen (neues Match). */
  leeren(): void {
    this.marken = [];
    this.anker.clear();
  }

  /**
   * Merkt sich die gezeichnete Stelle eines Panzers und setzt Marken, wenn er in der Waagerechten
   * weitergefahren ist (Fallen, bei dem er sich kaum seitlich bewegt, hinterlässt keine Spur).
   */
  aufnehmen(id: number, a: PanzerAnsicht, jetzt: number): void {
    const spur = a.aussehen?.spur ?? 0;
    const alt = this.anker.get(id);
    if (spur <= 0 || !alt) {
      this.anker.set(id, { x: a.x, y: a.y, paar: 0 });
      return;
    }
    const dx = a.x - alt.x;
    if (Math.abs(dx) > SPRUNG_WEIT || Math.abs(a.y - alt.y) > SPRUNG_WEIT) {
      alt.x = a.x;
      alt.y = a.y;
      return;
    }
    if (Math.abs(dx) < MARKEN_ABSTAND || Math.abs(a.y - alt.y) > Math.abs(dx) * 2) {
      // nur Fallen oder Stehen: Anker nachziehen, damit er nicht beim Landen eine Spur malt
      if (Math.abs(a.y - alt.y) > Math.abs(dx) * 2) alt.y = a.y;
      return;
    }
    alt.x = a.x;
    alt.y = a.y;
    alt.paar = 1 - alt.paar;
    this.marken.push({ x: a.x, y: a.y, neigung: a.neigung, spur, t: jetzt, paar: alt.paar });
    if (this.marken.length > MARKEN_MAX) this.marken.splice(0, this.marken.length - MARKEN_MAX);
  }

  zeichne(c: CanvasRenderingContext2D, jetzt: number): void {
    this.marken = this.marken.filter((m) => jetzt - m.t < SPUR_DAUER);
    for (const m of this.marken) {
      const alpha = 0.85 * (1 - (jetzt - m.t) / SPUR_DAUER);
      zeichneMarke(c, m.spur, m.x, m.y, m.neigung, alpha, m.paar);
    }
  }
}

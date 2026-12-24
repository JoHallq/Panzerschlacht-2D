/**
 * Bewegung am Himmel, sehr dezent: ein paar funkelnde Sterne und ab und zu eine Sternschnuppe.
 * Wird jedes Bild über das vorgezeichnete Hintergrundbild gelegt, vor dem Gelände.
 */
import type { Zufall } from './ausstoss';

interface Stern {
  x: number;
  y: number;
  r: number;
  takt: number;
  phase: number;
}

interface Schnuppe {
  x: number;
  y: number;
  vx: number;
  vy: number;
  start: number;
}

const STERNE = 26;
/** Sekunden, die eine Sternschnuppe sichtbar ist. */
export const SCHNUPPE_DAUER = 0.8;
/** Pause zwischen zwei Sternschnuppen: mindestens, plus zufällig bis. */
const PAUSE_MIN = 7;
const PAUSE_PLUS = 12;

export class Himmel {
  private readonly sterne: Stern[];
  private schnuppe: Schnuppe | null = null;
  private naechste: number | null = null;

  constructor(
    private readonly breite: number,
    private readonly zufall: Zufall = Math.random,
  ) {
    this.sterne = Array.from({ length: STERNE }, () => ({
      x: zufall() * breite,
      // über den fernen Hügeln
      y: 12 + zufall() * 320,
      r: 1 + zufall() * 1.8,
      takt: 0.8 + zufall() * 1.8,
      phase: zufall() * Math.PI * 2,
    }));
  }

  /** Die laufende Sternschnuppe zur Zeit `t` (Sekunden); startet bei Bedarf eine neue. */
  schnuppeBei(t: number): Schnuppe | null {
    this.naechste ??= t + PAUSE_MIN * 0.5 + this.zufall() * PAUSE_PLUS;
    if (t >= this.naechste) {
      const richtung = this.zufall() < 0.5 ? -1 : 1;
      this.schnuppe = {
        x: this.breite * (0.2 + 0.6 * this.zufall()),
        y: 30 + this.zufall() * 160,
        vx: richtung * (340 + this.zufall() * 160),
        vy: 110 + this.zufall() * 90,
        start: t,
      };
      this.naechste = t + PAUSE_MIN + this.zufall() * PAUSE_PLUS;
    }
    if (this.schnuppe && t - this.schnuppe.start >= SCHNUPPE_DAUER) this.schnuppe = null;
    return this.schnuppe;
  }

  zeichne(c: CanvasRenderingContext2D, t: number): void {
    c.save();
    c.fillStyle = '#ffffff';
    for (const s of this.sterne) {
      const hell = 0.5 + 0.5 * Math.sin(t * s.takt + s.phase);
      c.globalAlpha = 0.08 + 0.55 * hell * hell;
      const r = s.r * (0.8 + 0.4 * hell);
      c.beginPath();
      c.moveTo(s.x, s.y - r * 1.5);
      c.lineTo(s.x + r * 0.7, s.y);
      c.lineTo(s.x, s.y + r * 1.5);
      c.lineTo(s.x - r * 0.7, s.y);
      c.fill();
    }
    const sn = this.schnuppeBei(t);
    if (sn) {
      const alter = t - sn.start;
      const x = sn.x + sn.vx * alter;
      const y = sn.y + sn.vy * alter;
      const hell = Math.sin((alter / SCHNUPPE_DAUER) * Math.PI);
      c.strokeStyle = '#cfefff';
      c.lineCap = 'round';
      // Schweif aus drei Stücken, nach hinten schmaler und blasser
      for (let i = 0; i < 3; i++) {
        c.globalAlpha = hell * (0.7 - i * 0.22);
        c.lineWidth = 2 - i * 0.55;
        c.beginPath();
        c.moveTo(x - sn.vx * 0.045 * i, y - sn.vy * 0.045 * i);
        c.lineTo(x - sn.vx * 0.045 * (i + 1), y - sn.vy * 0.045 * (i + 1));
        c.stroke();
      }
    }
    c.restore();
  }
}

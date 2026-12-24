/** Kurzes, dezentes Bildschirm-Wackeln. Es addiert sich nicht: der stärkste Stoß zählt. */
export const WACKELN_MAX = 6;
export const WACKELN_DAUER = 0.35;

export class Wackeln {
  private staerke = 0;
  private zeit = WACKELN_DAUER;

  /** Momentane Auslenkung in Weltpixeln, klingt quadratisch ab. */
  get amplitude(): number {
    const rest = Math.max(0, 1 - this.zeit / WACKELN_DAUER);
    return this.staerke * rest * rest;
  }

  stoss(pixel: number): void {
    if (!(pixel > 0) || pixel <= this.amplitude) return;
    this.staerke = Math.min(WACKELN_MAX, pixel);
    this.zeit = 0;
  }

  schritt(dt: number): void {
    this.zeit = Math.min(WACKELN_DAUER, this.zeit + dt);
  }

  versatz(): { x: number; y: number } {
    const a = this.amplitude;
    return { x: a * Math.sin(this.zeit * 95 + 1), y: a * Math.cos(this.zeit * 71) };
  }

  leeren(): void {
    this.staerke = 0;
    this.zeit = WACKELN_DAUER;
  }

  /**
   * Verschiebt die Zeichenfläche um den Versatz. Damit am Rand kein leerer Streifen erscheint, wird
   * zugleich um die Mitte so weit vergrößert, wie verschoben werden kann.
   */
  anwenden(c: CanvasRenderingContext2D, breite: number, hoehe: number): void {
    const a = this.amplitude;
    if (a < 0.05) return;
    const v = this.versatz();
    const k = 1 + (2 * a) / Math.min(breite, hoehe);
    c.translate(breite / 2 + v.x, hoehe / 2 + v.y);
    c.scale(k, k);
    c.translate(-breite / 2, -hoehe / 2);
  }
}

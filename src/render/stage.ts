/**
 * Bühne: Das logische Spielfeld wird mit gleichbleibendem Seitenverhältnis ins Fenster eingepasst,
 * die Ränder bleiben dunkel. Scharf auf HiDPI, kein Zoom.
 */
export const RAND_FARBE = '#02030a';

export class Stage {
  readonly ctx: CanvasRenderingContext2D;
  /** Geräte-Pixel pro CSS-Pixel. */
  dpr = 1;
  /** CSS-Pixel pro Welteinheit. */
  scale = 1;
  /** Versatz des Spielfelds in CSS-Pixeln. */
  offsetX = 0;
  offsetY = 0;

  constructor(
    readonly canvas: HTMLCanvasElement,
    readonly worldW: number,
    readonly worldH: number,
  ) {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D wird nicht unterstützt');
    this.ctx = ctx;
    this.anpassen();
  }

  /** Geräte-Pixel pro Welteinheit. */
  get pxScale(): number {
    return this.scale * this.dpr;
  }

  /** Passt die Canvas-Größe und die Einpassung an das Fenster an. */
  anpassen(): void {
    const cw = this.canvas.clientWidth;
    const ch = this.canvas.clientHeight;
    this.dpr = window.devicePixelRatio || 1;
    const bw = Math.max(1, Math.round(cw * this.dpr));
    const bh = Math.max(1, Math.round(ch * this.dpr));
    if (this.canvas.width !== bw || this.canvas.height !== bh) {
      this.canvas.width = bw;
      this.canvas.height = bh;
    }
    this.scale = Math.min(cw / this.worldW, ch / this.worldH) || 1;
    this.offsetX = (cw - this.worldW * this.scale) / 2;
    this.offsetY = (ch - this.worldH * this.scale) / 2;
  }

  /** Beginnt ein Bild: Ränder füllen, Weltkoordinaten setzen, auf das Spielfeld beschneiden. */
  beginne(): void {
    this.anpassen();
    const { ctx, dpr } = this;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = RAND_FARBE;
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    const k = this.pxScale;
    ctx.setTransform(k, 0, 0, k, this.offsetX * dpr, this.offsetY * dpr);
    ctx.beginPath();
    ctx.rect(0, 0, this.worldW, this.worldH);
    ctx.clip();
  }

  beende(): void {
    this.ctx.restore();
  }

  /** Fensterkoordinaten (clientX/clientY) in Weltkoordinaten umrechnen. */
  zuWelt(clientX: number, clientY: number): { x: number; y: number } {
    const r = this.canvas.getBoundingClientRect();
    return {
      x: (clientX - r.left - this.offsetX) / this.scale,
      y: (clientY - r.top - this.offsetY) / this.scale,
    };
  }
}

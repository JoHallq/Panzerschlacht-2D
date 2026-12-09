/**
 * Nachthimmel im Neon-Stil (siehe neon() in docs/stil.html): Verlauf, feines Raster, Rautensterne,
 * achteckige Sonne mit Streifen, ferne Hügel. Wird einmal in ein Offscreen-Canvas gezeichnet.
 * Die Zufallswerte kommen aus einem festen Seed, der Himmel sieht also immer gleich aus.
 */

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function raute(c: CanvasRenderingContext2D, x: number, y: number, k: number): void {
  c.beginPath();
  c.moveTo(x, y - k);
  c.lineTo(x + k, y);
  c.lineTo(x, y + k);
  c.lineTo(x - k, y);
  c.closePath();
}

function zeichneHimmel(c: CanvasRenderingContext2D, W: number, H: number): void {
  const r = mulberry32(20240607);

  const himmel = c.createLinearGradient(0, 0, 0, H);
  himmel.addColorStop(0, '#04051a');
  himmel.addColorStop(1, '#1c0b38');
  c.fillStyle = himmel;
  c.fillRect(0, 0, W, H);

  // feines Raster
  c.strokeStyle = '#3a2a80';
  c.globalAlpha = 0.35;
  c.lineWidth = 1.2;
  c.beginPath();
  for (let x = 0; x <= W; x += 80) {
    c.moveTo(x, 0);
    c.lineTo(x, H);
  }
  for (let y = 0; y <= H; y += 80) {
    c.moveTo(0, y);
    c.lineTo(W, y);
  }
  c.stroke();
  c.globalAlpha = 1;

  // Rautensterne oben
  c.fillStyle = '#ffffff';
  for (let i = 0; i < 34; i++) {
    const x = r() * W;
    const y = r() * 400;
    const k = 1.4 + r() * 2.6;
    c.globalAlpha = 0.3 + r() * 0.6;
    raute(c, x, y, k);
    c.fill();
  }
  c.globalAlpha = 1;

  // achteckige Sonne mit Verlauf und dunklen Streifen
  const sx = 1259;
  const sy = 224;
  const sr = 101;
  const sonne = c.createLinearGradient(0, sy - sr, 0, sy + sr);
  sonne.addColorStop(0, '#ffe14d');
  sonne.addColorStop(1, '#ff3d8b');
  c.fillStyle = sonne;
  c.globalAlpha = 0.9;
  c.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4 + Math.PI / 8;
    const x = sx + Math.cos(a) * sr;
    const y = sy + Math.sin(a) * sr;
    if (i === 0) c.moveTo(x, y);
    else c.lineTo(x, y);
  }
  c.closePath();
  c.fill();
  c.globalAlpha = 1;
  c.fillStyle = '#13092f';
  for (let k = 0; k < 4; k++) c.fillRect(sx - 112, sy + 12 + k * 21, 224, 5.3 + k * 2.67);

  // ferne Hügelsilhouette
  c.fillStyle = '#1a1240';
  c.globalAlpha = 0.9;
  c.beginPath();
  c.moveTo(-50, H);
  for (let x = -50; x <= W + 100; x += 130 + r() * 80) c.lineTo(x, 360 + r() * 120);
  c.lineTo(W + 100, H);
  c.closePath();
  c.fill();
  c.globalAlpha = 1;
}

export class Hintergrund {
  private cache: HTMLCanvasElement | null = null;
  private cacheScale = 0;

  constructor(
    private readonly worldW: number,
    private readonly worldH: number,
  ) {}

  draw(ctx: CanvasRenderingContext2D, pxScale: number): void {
    const scale = Math.round(pxScale * 100) / 100;
    if (!this.cache || this.cacheScale !== scale) {
      this.cache ??= document.createElement('canvas');
      this.cache.width = Math.max(1, Math.round(this.worldW * scale));
      this.cache.height = Math.max(1, Math.round(this.worldH * scale));
      const c = this.cache.getContext('2d');
      if (!c) throw new Error('Canvas 2D wird nicht unterstützt');
      c.setTransform(scale, 0, 0, scale, 0, 0);
      zeichneHimmel(c, this.worldW, this.worldH);
      this.cacheScale = scale;
    }
    ctx.drawImage(this.cache, 0, 0, this.worldW, this.worldH);
  }
}

import type { Umgebungsart } from '../sim/umgebung';

/**
 * Nachthimmel im Neon-Stil (siehe neon() in docs/stil.html): Verlauf, Rautensterne,
 * achteckige Sonne mit Streifen, ferne Hügel. Auf dem Mond steht die Erde am Himmel, in der Nacht eine Sichel. Wird einmal in ein Offscreen-Canvas gezeichnet.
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

/** Vieleck um (x, y) mit n Ecken. */
function vieleck(c: CanvasRenderingContext2D, x: number, y: number, r: number, n: number): void {
  c.beginPath();
  for (let i = 0; i < n; i++) {
    const a = (i * 2 * Math.PI) / n + Math.PI / n;
    if (i === 0) c.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
    else c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
  }
  c.closePath();
}

/** Die Erde am Himmel des Mondes: blaues Vieleck mit Land, Schattenseite und Schein. */
function zeichneErde(c: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  c.save();
  c.fillStyle = '#2af5ff';
  for (const [rr, a] of [
    [r + 22, 0.05],
    [r + 10, 0.1],
  ] as const) {
    c.globalAlpha = a;
    vieleck(c, x, y, rr, 12);
    c.fill();
  }
  c.globalAlpha = 1;
  vieleck(c, x, y, r, 12);
  c.fillStyle = '#2466d8';
  c.fill();
  c.clip();
  const land: [number, number][][] = [
    [
      [-70, -40],
      [-25, -62],
      [5, -30],
      [-18, -8],
      [-52, -4],
    ],
    [
      [-12, 2],
      [22, 14],
      [14, 48],
      [-6, 72],
      [-24, 34],
    ],
    [
      [28, -58],
      [70, -48],
      [62, -14],
      [34, -22],
    ],
    [
      [46, 16],
      [78, 8],
      [68, 44],
    ],
  ];
  c.fillStyle = '#3dbf8a';
  for (const ecken of land) {
    c.beginPath();
    ecken.forEach(([dx, dy], i) => (i === 0 ? c.moveTo(x + dx, y + dy) : c.lineTo(x + dx, y + dy)));
    c.closePath();
    c.fill();
  }
  c.fillStyle = 'rgba(2, 3, 14, 0.62)';
  vieleck(c, x + r * 0.62, y + r * 0.2, r, 12);
  c.fill();
  c.restore();
}

/** Mondsichel der Nacht. */
function zeichneSichel(c: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  c.save();
  c.beginPath();
  c.rect(x - 2 * r, y - 2 * r, 4 * r, 4 * r);
  // die zweite Scheibe schneidet heraus: nur außerhalb von ihr wird gezeichnet
  c.moveTo(x + r * 0.45 + r * 0.9, y - r * 0.2);
  c.arc(x + r * 0.45, y - r * 0.2, r * 0.9, 0, Math.PI * 2);
  c.clip('evenodd');
  c.fillStyle = '#dfe6f5';
  vieleck(c, x, y, r, 14);
  c.fill();
  c.restore();
}

function zeichneHimmel(c: CanvasRenderingContext2D, W: number, H: number, art: Umgebungsart): void {
  const r = mulberry32(20240607);
  const verlauf = {
    normal: ['#060b16', '#16283f'],
    mond: ['#010106', '#0b0d1e'],
    nacht: ['#010208', '#070a1c'],
  }[art];

  const himmel = c.createLinearGradient(0, 0, 0, H);
  himmel.addColorStop(0, verlauf[0]!);
  himmel.addColorStop(1, verlauf[1]!);
  c.fillStyle = himmel;
  c.fillRect(0, 0, W, H);

  // Rautensterne oben
  c.fillStyle = '#ffffff';
  const sterne = art === 'normal' ? 34 : art === 'mond' ? 160 : 70;
  for (let i = 0; i < sterne; i++) {
    const x = r() * W;
    const y = r() * (art === 'mond' ? 560 : 400);
    const k = art === 'mond' && i >= 34 ? 0.8 + r() * 1.4 : 1.4 + r() * 2.6;
    c.globalAlpha = 0.3 + r() * 0.6;
    raute(c, x, y, k);
    c.fill();
  }
  c.globalAlpha = 1;

  if (art === 'mond') zeichneErde(c, 1259, 224, 88);
  else if (art === 'nacht') zeichneSichel(c, 1259, 200, 52);
  else zeichneSonne(c);

  // ferne Hügelsilhouette
  c.fillStyle = { normal: '#142235', mond: '#1b1d2c', nacht: '#0a0c1e' }[art];
  c.globalAlpha = 0.9;
  c.beginPath();
  c.moveTo(-50, H);
  for (let x = -50; x <= W + 100; x += 130 + r() * 80) c.lineTo(x, 360 + r() * 120);
  c.lineTo(W + 100, H);
  c.closePath();
  c.fill();
  c.globalAlpha = 1;
}

/** Achteckige Sonne mit Verlauf und dunklen Streifen. */
function zeichneSonne(c: CanvasRenderingContext2D): void {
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
  c.fillStyle = '#0d1828';
  for (let k = 0; k < 4; k++) c.fillRect(sx - 112, sy + 12 + k * 21, 224, 5.3 + k * 2.67);
}

export class Hintergrund {
  private cache: HTMLCanvasElement | null = null;
  private cacheScale = 0;
  private cacheArt: Umgebungsart = 'normal';

  constructor(
    private readonly worldW: number,
    private readonly worldH: number,
  ) {}

  draw(ctx: CanvasRenderingContext2D, pxScale: number, art: Umgebungsart = 'normal'): void {
    const scale = Math.round(pxScale * 100) / 100;
    if (!this.cache || this.cacheScale !== scale || this.cacheArt !== art) {
      this.cache ??= document.createElement('canvas');
      this.cache.width = Math.max(1, Math.round(this.worldW * scale));
      this.cache.height = Math.max(1, Math.round(this.worldH * scale));
      const c = this.cache.getContext('2d');
      if (!c) throw new Error('Canvas 2D wird nicht unterstützt');
      c.setTransform(scale, 0, 0, scale, 0, 0);
      zeichneHimmel(c, this.worldW, this.worldH, art);
      this.cacheScale = scale;
      this.cacheArt = art;
    }
    ctx.drawImage(this.cache, 0, 0, this.worldW, this.worldH);
  }
}

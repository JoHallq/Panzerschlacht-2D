import { AIR, ROCK, type Terrain } from '../sim/terrain';
import {
  baueDreiecksgitter,
  baueGelaendeform,
  type Dreiecksgitter,
  type Gelaendeform,
} from './terrainMesh';

const GRAS = ['#4f7445', '#5a8350', '#46683d', '#628c55'];
const ERDE = ['#4a3a2c', '#3f3125', '#54432f'];
const FELS = ['#3b3c46', '#44454f', '#35363f'];
const OBERKANTE = '#86b36a';
/** So tief unter der Oberfläche (in Pixeln) gilt ein Dreieck noch als Gras. */
const GRAS_TIEFE = 40;

/**
 * Tiefe unter der Oberfläche an (x, y): 0 in Luft über dem Boden, sonst Abstand nach oben bis zur Luft.
 * Gibt -1 zurück, wenn weit und breit kein Boden ist.
 */
function tiefeUnterOberflaeche(t: Terrain, x: number, y: number): number {
  // auf das Spielfeld klemmen: außerhalb ist links/rechts Luft, unten Fels, das ergäbe falsches Gras
  const px = Math.min(t.width - 1, Math.max(0, Math.round(x)));
  const py = Math.round(y);
  if (t.get(px, py) === AIR) {
    for (let d = 2; d <= GRAS_TIEFE; d += 2) if (t.isSolid(px, py + d)) return 0;
    return -1;
  }
  for (let d = 2; d <= GRAS_TIEFE * 2; d += 2) if (t.get(px, py - d) === AIR) return d;
  return GRAS_TIEFE * 2;
}

/** Enthält das Rechteck irgendwo Boden? Grob abgetastet, nur zum Weglassen unsichtbarer Dreiecke. */
function hatBoden(t: Terrain, x0: number, y0: number, x1: number, y1: number): boolean {
  const xa = Math.max(0, Math.floor(x0));
  const xb = Math.min(t.width - 1, Math.ceil(x1));
  const ya = Math.max(0, Math.floor(y0));
  const yb = Math.min(t.height - 1, Math.ceil(y1));
  for (let y = ya; y <= yb + 4; y += 4) {
    const yy = Math.min(y, t.height - 1);
    if (yy < 0 || ya > yb) return false;
    for (let x = xa; x <= xb + 4; x += 4) {
      if (t.mask[yy * t.width + Math.min(x, t.width - 1)] !== AIR) return true;
    }
  }
  return false;
}

/**
 * Zeichnet das Gelände als Low-Poly in ein Offscreen-Canvas und merkt es sich.
 * Die Geometrie wird nur bei geänderter `terrain.version` neu berechnet, das Bild zusätzlich,
 * wenn sich der Maßstab ändert (Fenstergröße), damit es scharf bleibt. Ändert sich das Gelände
 * schnell hintereinander (viele Explosionen), wird höchstens alle NEU_ABSTAND_MS neu gezeichnet.
 */
/** Gelände höchstens so oft neu zeichnen, wenn es sich schnell hintereinander ändert (ms). */
export const NEU_ABSTAND_MS = 80;

export class TerrainLayer {
  /** Dauer der letzten Neuberechnung in ms (Zerlegen plus Zeichnen). */
  letzteDauerMs = 0;
  private readonly gitter: Dreiecksgitter;
  private form: Gelaendeform | null = null;
  private formVersion = -1;
  private formTerrain: Terrain | null = null;
  private cache: HTMLCanvasElement | null = null;
  private bildVersion = -1;
  private bildScale = 0;
  private bildZeit = -Infinity;

  constructor(
    private readonly worldW: number,
    private readonly worldH: number,
  ) {
    this.gitter = baueDreiecksgitter(worldW, worldH);
  }

  /** Zeichnet das Gelände in `ctx` (Weltkoordinaten). `pxScale` = Geräte-Pixel pro Welteinheit. */
  draw(ctx: CanvasRenderingContext2D, terrain: Terrain, pxScale: number): void {
    const scale = Math.round(pxScale * 100) / 100;
    const jetzt = performance.now();
    const veraltet =
      this.bildVersion !== terrain.version && jetzt - this.bildZeit >= NEU_ABSTAND_MS;
    if (!this.cache || this.formTerrain !== terrain || this.bildScale !== scale || veraltet) {
      const t0 = jetzt;
      if (this.formTerrain !== terrain || this.formVersion !== terrain.version || !this.form) {
        this.form = baueGelaendeform(terrain.mask, terrain.width, terrain.height);
        this.formTerrain = terrain;
        this.formVersion = terrain.version;
      }
      this.cache ??= document.createElement('canvas');
      // Größe nur setzen, wenn sie sich ändert (das legt die Bildfläche jedes Mal neu an)
      const breite = Math.max(1, Math.round(this.worldW * scale));
      const hoehe = Math.max(1, Math.round(this.worldH * scale));
      if (this.cache.width !== breite) this.cache.width = breite;
      if (this.cache.height !== hoehe) this.cache.height = hoehe;
      const c = this.cache.getContext('2d');
      if (!c) throw new Error('Canvas 2D wird nicht unterstützt');
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.clearRect(0, 0, breite, hoehe);
      c.setTransform(scale, 0, 0, scale, 0, 0);
      this.zeichneFlaechen(c, terrain, this.form);
      this.bildVersion = terrain.version;
      this.bildScale = scale;
      this.bildZeit = jetzt;
      this.letzteDauerMs = performance.now() - t0;
    }
    ctx.drawImage(this.cache, 0, 0, this.worldW, this.worldH);
  }

  private zeichneFlaechen(c: CanvasRenderingContext2D, t: Terrain, form: Gelaendeform): void {
    // Umriss als Clip, gerade-ungerade Regel: Höhlen und Inseln stimmen automatisch.
    const clip = new Path2D();
    for (const loop of form.umrisse) {
      loop.forEach((p, i) => (i === 0 ? clip.moveTo(p.x, p.y) : clip.lineTo(p.x, p.y)));
      clip.closePath();
    }
    c.save();
    c.clip(clip, 'evenodd');

    const { punkte, seeds, anzahl } = this.gitter;
    const kanten = new Path2D();
    for (let k = 0; k < anzahl; k++) {
      const o = k * 6;
      const x0 = punkte[o]!;
      const y0 = punkte[o + 1]!;
      const x1 = punkte[o + 2]!;
      const y1 = punkte[o + 3]!;
      const x2 = punkte[o + 4]!;
      const y2 = punkte[o + 5]!;
      if (
        !hatBoden(
          t,
          Math.min(x0, x1, x2),
          Math.min(y0, y1, y2),
          Math.max(x0, x1, x2),
          Math.max(y0, y1, y2),
        )
      )
        continue;
      const cx = (x0 + x1 + x2) / 3;
      const cy = (y0 + y1 + y2) / 3;
      const seed = seeds[k]!;
      let palette = ERDE;
      if (t.get(Math.min(t.width - 1, Math.max(0, Math.round(cx))), Math.round(cy)) === ROCK)
        palette = FELS;
      else {
        const tiefe = tiefeUnterOberflaeche(t, cx, cy);
        if (tiefe >= 0 && tiefe < GRAS_TIEFE) palette = GRAS;
      }
      c.fillStyle = palette[seed % palette.length]!;
      c.beginPath();
      c.moveTo(x0, y0);
      c.lineTo(x1, y1);
      c.lineTo(x2, y2);
      c.closePath();
      c.fill();
      kanten.moveTo(x0, y0);
      kanten.lineTo(x1, y1);
      kanten.lineTo(x2, y2);
      kanten.closePath();
    }

    // Der unzerstörbare Boden ganz unten: dunkle, graue Kacheln.
    for (let x = 0; x < t.width; x += 24) {
      const xm = Math.min(t.width - 1, x + 12);
      let y = t.height - 1;
      if (t.get(xm, y) !== ROCK) continue;
      while (y > 0 && t.get(xm, y - 1) === ROCK) y--;
      c.fillStyle = FELS[hashX(x) % FELS.length]!;
      c.fillRect(x, y, 24, t.height - y + 8);
      kanten.rect(x, y, 24, t.height - y + 8);
    }

    c.strokeStyle = 'rgba(0,0,0,.18)';
    c.lineWidth = 0.7;
    c.lineJoin = 'round';
    c.stroke(kanten);
    c.restore();

    // Oberkante als Linie, ohne Leuchten.
    c.strokeStyle = OBERKANTE;
    c.lineWidth = 2.4;
    c.lineJoin = 'miter';
    // spitze Knicke sonst als lange Zacken über der Oberfläche
    c.miterLimit = 2;
    c.lineCap = 'butt';
    for (const lauf of form.oberkanten) {
      c.beginPath();
      lauf.forEach((p, i) => (i === 0 ? c.moveTo(p.x, p.y) : c.lineTo(p.x, p.y)));
      c.stroke();
    }
  }
}

function hashX(x: number): number {
  return Math.imul(x + 7, 0x9e3779b1) >>> 20;
}

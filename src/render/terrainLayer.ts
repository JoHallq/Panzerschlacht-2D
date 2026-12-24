/**
 * Das Gelände: einfarbig je Biom (biom.ts), nach unten etwas dunkler, mit heller Kante. Es wird in
 * ein Offscreen-Canvas gezeichnet und gemerkt. Neu gerechnet wird nur bei geänderter
 * `terrain.version`, anderem Maßstab (Fenstergröße) oder Biom. Ändert sich das Gelände schnell
 * hintereinander (viele Explosionen), wird höchstens alle NEU_ABSTAND_MS neu gezeichnet.
 */
import { ROCK_H, type Terrain } from '../sim/terrain';
import { BIOME, rgb, type Biom } from './biom';
import { baueGelaendeform, type Gelaendeform } from './terrainMesh';

/** Gelände höchstens so oft neu zeichnen, wenn es sich schnell hintereinander ändert (ms). */
export const NEU_ABSTAND_MS = 80;
/** Rasterweite des Tiefenverlaufs in Pixeln; er wird weich hochgezogen. */
const RASTER = 8;
/** Der Verlauf folgt der Oberfläche, über so viele Spalten des Rasters geglättet. */
const GLATT = 28;
/** Helligkeit ganz tief unten und die Tiefe (Pixel), auf der es dorthin geht. */
const TIEF_HELL = 0.42;
const TIEF_WEG = 230;

/** Helligkeit des Bodens in der Tiefe d unter der Oberfläche: 1 oben, unten TIEF_HELL. */
export function tiefenHelligkeit(d: number): number {
  return TIEF_HELL + (1 - TIEF_HELL) * Math.exp(-Math.max(0, d) / TIEF_WEG);
}

/** Gleitendes Mittel über halb Nachbarn nach jeder Seite. */
export function glaette(werte: readonly number[], halb: number): number[] {
  return werte.map((_, i) => {
    let summe = 0;
    let n = 0;
    for (let k = Math.max(0, i - halb); k <= Math.min(werte.length - 1, i + halb); k++) {
      summe += werte[k]!;
      n++;
    }
    return summe / n;
  });
}

export class TerrainLayer {
  /** Dauer der letzten Neuberechnung in ms. */
  letzteDauerMs = 0;
  /** Das fertige Bild des Geländes (sonst durchsichtig), für das Licht auf dem Boden. */
  cache: HTMLCanvasElement | null = null;
  private verlauf: HTMLCanvasElement | null = null;
  private form: Gelaendeform | null = null;
  private formVersion = -1;
  private formTerrain: Terrain | null = null;
  private bildVersion = -1;
  private bildScale = 0;
  private bildZeit = -Infinity;
  private bildBiom: Biom | null = null;

  constructor(
    private readonly worldW: number,
    private readonly worldH: number,
  ) {}

  /** Zeichnet das Gelände in `ctx` (Weltkoordinaten). `pxScale` = Geräte-Pixel pro Welteinheit. */
  draw(
    ctx: CanvasRenderingContext2D,
    terrain: Terrain,
    pxScale: number,
    biom: Biom = 'normal',
  ): void {
    const scale = Math.round(pxScale * 100) / 100;
    const jetzt = performance.now();
    const veraltet =
      this.bildVersion !== terrain.version && jetzt - this.bildZeit >= NEU_ABSTAND_MS;
    if (
      !this.cache ||
      this.formTerrain !== terrain ||
      this.bildScale !== scale ||
      this.bildBiom !== biom ||
      veraltet
    ) {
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
      this.zeichneFlaeche(c, terrain, this.form, biom);
      this.bildVersion = terrain.version;
      this.bildScale = scale;
      this.bildBiom = biom;
      this.bildZeit = jetzt;
      this.letzteDauerMs = performance.now() - jetzt;
    }
    ctx.drawImage(this.cache, 0, 0, this.worldW, this.worldH);
  }

  private zeichneFlaeche(
    c: CanvasRenderingContext2D,
    t: Terrain,
    form: Gelaendeform,
    biom: Biom,
  ): void {
    // Umriss als Clip, gerade-ungerade Regel: Höhlen und Inseln stimmen automatisch.
    const clip = new Path2D();
    for (const loop of form.umrisse) {
      loop.forEach((p, i) => (i === 0 ? clip.moveTo(p.x, p.y) : clip.lineTo(p.x, p.y)));
      clip.closePath();
    }
    c.save();
    c.clip(clip, 'evenodd');
    c.drawImage(this.tiefenBild(t, biom), 0, 0, this.worldW, this.worldH);
    // der unzerstörbare Boden ganz unten
    c.fillStyle = `rgb(${rgb(BIOME[biom].boden, 0.24).join(',')})`;
    c.fillRect(0, t.height - ROCK_H, t.width, ROCK_H + 8);
    c.restore();

    // Oberkante als Linie, ohne Leuchten.
    c.strokeStyle = BIOME[biom].kante;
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

  /** Die Bodenfarbe mit dem Tiefenverlauf, klein gerechnet (ein Pixel je RASTER). */
  private tiefenBild(t: Terrain, biom: Biom): HTMLCanvasElement {
    const nx = Math.ceil(t.width / RASTER);
    const ny = Math.ceil(t.height / RASTER);
    const bild = (this.verlauf ??= document.createElement('canvas'));
    if (bild.width !== nx) bild.width = nx;
    if (bild.height !== ny) bild.height = ny;
    const c = bild.getContext('2d')!;
    const daten = c.createImageData(nx, ny);
    const roh = Array.from({ length: nx }, (_, i) =>
      t.surfaceY(Math.min(t.width - 1, i * RASTER + RASTER / 2)),
    );
    const oben = glaette(roh, GLATT);
    const [r, g, b] = rgb(BIOME[biom].boden);
    for (let i = 0; i < nx; i++) {
      for (let j = 0; j < ny; j++) {
        const k = tiefenHelligkeit(j * RASTER + RASTER / 2 - oben[i]!);
        const o = (j * nx + i) * 4;
        daten.data[o] = r * k;
        daten.data[o + 1] = g * k;
        daten.data[o + 2] = b * k;
        daten.data[o + 3] = 255;
      }
    }
    c.putImageData(daten, 0, 0);
    return bild;
  }
}

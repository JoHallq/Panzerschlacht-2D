/**
 * Licht und Nebel, reine Anzeige: Leuchtende Schüsse, Explosionen, Effekte und die Lava hellen den
 * leichten Nebel in der Luft und den Boden um sich herum auf. Alles wird auf kleinen Canvases
 * (ein Viertel der Welt) gerechnet und weich hochgezogen, das bleibt auch bei vielen Schüssen billig.
 */
import { SUB_ONE } from '../sim/projectile';
import { weapon } from '../sim/weapons';
import { geschossBild, type Groesse } from '../sim/weapons/geschosse';
import { EXPLOSION_TICKS, type World } from '../sim/world';
import { BIOME, rgb, type Biom } from './biom';

const TEILER = 4;
/** Wie stark der Nebel ohne Licht zu sehen ist und wie stark Licht ihn und den Boden aufhellt. */
const NEBEL_GRUND = 0.36;
const NEBEL_LICHT = 0.95;
const BODEN_LICHT = 0.85;
/** So weit reicht das Licht; hell ist nur die Mitte, der Rest läuft lang und schwach aus. */
const REICHWEITE: Record<Groesse, number> = {
  winzig: 170,
  klein: 190,
  mittel: 250,
  gross: 320,
  riesig: 350,
};
/** Um so viel weiter leuchtet ein Geschoss mit eigener Himmelsfarbe. */
const HIMMEL = 1.8;
/** Bodenlicht trifft nur die Oberfläche: So tief (Pixel) reicht es, in Stufen schwächer. */
const TIEFE = [6, 14, 26, 44, 68] as const;
/** So viele Pixel zieht der Nebel pro Sekunde, zwei Schichten gegeneinander. */
const ZUG = [9, -5] as const;

export interface Lichtpunkt {
  x: number;
  y: number;
  r: number;
  farbe: string;
  /** 0 (aus) bis 1 (hell). */
  staerke: number;
}

/** Alle Lichtquellen der Welt. Viele Geschosse auf einmal leuchten je etwas schwächer. */
export function lichtpunkte(welt: World): Lichtpunkt[] {
  const aus: Lichtpunkt[] = [];
  const fliegen = welt.projectiles.filter((p) => p.wait === 0);
  const teil = Math.max(1, fliegen.length / 3) ** -0.75;
  for (const p of fliegen) {
    const b = geschossBild(weapon(p.weapon));
    // manche Schüsse färben den ganzen Himmel um sich herum
    const r = REICHWEITE[b.groesse] * (b.himmel ? HIMMEL : 1);
    aus.push({
      x: p.x / SUB_ONE,
      y: p.y / SUB_ONE,
      r,
      farbe: b.himmel ?? b.farbe,
      staerke: 0.9 * teil * flackern(welt.tick, p.age),
    });
  }
  const mild = 1 / Math.sqrt(Math.max(1, welt.effekte.length / 3));
  for (const e of welt.effekte) {
    const farbe = geschossBild(weapon(e.weapon)).farbe;
    aus.push({ x: e.x, y: e.y, r: 200, farbe, staerke: 0.6 * mild });
  }
  for (const e of welt.explosions) {
    const alter = (welt.tick - e.tick) / EXPLOSION_TICKS;
    if (alter < 0 || alter >= 1) continue;
    const staerke = (1 - alter) * (1 - alter);
    aus.push({
      x: e.x,
      y: e.y,
      r: Math.max(240, Math.min(620, 160 + e.r * 6)),
      farbe: knallFarbe(e.weapon),
      staerke,
    });
  }
  return aus;
}

/** Licht einer Explosion: Farbe ihres Knalls, ohne eigenen (Wrack) warmes Orange. */
function knallFarbe(waffe: number | undefined): string {
  return (waffe !== undefined && geschossBild(weapon(waffe)).knall?.farben[0]) || '#ffb45a';
}

/** Leichtes Flackern, damit das Licht lebt (0,85 bis 1). */
function flackern(tick: number, versatz: number): number {
  return 0.925 + 0.045 * Math.sin(tick * 0.9 + versatz) + 0.03 * Math.sin(tick * 0.37);
}

/**
 * Helligkeit im Abstand d (0 = Quelle, 1 = Rand): fällt wie echtes Licht mit dem Quadrat ab und
 * läuft am Rand ohne sichtbare Kante auf 0 aus.
 */
export function lichtAbfall(d: number): number {
  if (d >= 1) return 0;
  const fenster = (1 - d * d) ** 2;
  return fenster / (1 + (d / 0.16) ** 2);
}

/** Weiches, nahtlos kachelbares Rauschen mit Werten von 0 bis 1 (Breite b, Höhe h). */
export function nebelRauschen(b: number, h: number, zufall: () => number): Float32Array {
  const aus = new Float32Array(b * h);
  let summe = 0;
  for (const [zellen, gewicht] of [
    [4, 1],
    [9, 0.55],
    [19, 0.28],
  ] as const) {
    const reihen = Math.max(2, Math.round((zellen * h) / b) + 1);
    const g = Float32Array.from({ length: zellen * (reihen + 1) }, zufall);
    summe += gewicht;
    for (let y = 0; y < h; y++) {
      const v = (y / h) * (reihen - 1);
      const j = Math.floor(v);
      const fy = (v - j) ** 2 * (3 - 2 * (v - j));
      for (let x = 0; x < b; x++) {
        const u = (x / b) * zellen;
        const i = Math.floor(u);
        const fx = (u - i) ** 2 * (3 - 2 * (u - i));
        const i1 = (i + 1) % zellen;
        const oben = g[j * zellen + i]! * (1 - fx) + g[j * zellen + i1]! * fx;
        const unten = g[(j + 1) * zellen + i]! * (1 - fx) + g[(j + 1) * zellen + i1]! * fx;
        aus[y * b + x]! += gewicht * (oben * (1 - fy) + unten * fy);
      }
    }
  }
  return aus.map((v) => v / summe);
}

function leinwand(b: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const bild = document.createElement('canvas');
  bild.width = b;
  bild.height = h;
  return [bild, bild.getContext('2d')!];
}

export class Licht {
  private readonly b: number;
  private readonly h: number;
  private readonly licht: [HTMLCanvasElement, CanvasRenderingContext2D];
  private readonly mische: [HTMLCanvasElement, CanvasRenderingContext2D];
  private readonly boden: [HTMLCanvasElement, CanvasRenderingContext2D];
  private readonly nebel: [HTMLCanvasElement, CanvasRenderingContext2D];
  private readonly schwaden: HTMLCanvasElement;
  private readonly flecken = new Map<string, HTMLCanvasElement>();
  private hell = false;

  constructor(
    private readonly worldW: number,
    private readonly worldH: number,
  ) {
    this.b = Math.ceil(worldW / TEILER);
    this.h = Math.ceil(worldH / TEILER);
    this.licht = leinwand(this.b, this.h);
    this.mische = leinwand(this.b, this.h);
    this.boden = leinwand(this.b, this.h);
    this.nebel = leinwand(this.b, this.h);
    this.schwaden = this.baueSchwaden();
  }

  /** Vor dem Gelände: Lichter sammeln, Nebel und beleuchteten Nebel zeichnen. */
  zeichneNebel(
    c: CanvasRenderingContext2D,
    welt: World,
    biom: Biom,
    sekunden: number,
    lavaHoehe: number,
  ): void {
    this.sammle(welt, lavaHoehe);
    const { nebel: farbe, dichte } = BIOME[biom];
    const [bild, n] = this.nebel;
    n.globalCompositeOperation = 'source-over';
    n.clearRect(0, 0, this.b, this.h);
    ZUG.forEach((tempo, i) => {
      const weg = (((sekunden * tempo) / TEILER + i * 170) % this.b) + this.b;
      const x = -(weg % this.b);
      n.globalAlpha = i === 0 ? 1 : 0.6;
      n.drawImage(this.schwaden, x, 0);
    });
    n.globalAlpha = 1;
    // Licht nur dort, wo Nebel ist
    if (this.hell) {
      const [, m] = this.mische;
      this.kopiereLicht(m);
      m.drawImage(bild, 0, 0);
      m.globalCompositeOperation = 'source-over';
    }
    n.globalCompositeOperation = 'source-in';
    n.fillStyle = farbe;
    n.fillRect(0, 0, this.b, this.h);
    c.save();
    c.globalAlpha = NEBEL_GRUND * dichte;
    c.drawImage(bild, 0, 0, this.worldW, this.worldH);
    c.restore();
    // das Licht zuletzt: unter dem Nebel würde es grau
    if (this.hell) this.darueber(c, this.mische[0], Math.min(1, NEBEL_LICHT * dichte));
  }

  /** Nach dem Gelände: die Oberfläche des Bodens wird um die Lichter herum heller, nach innen immer schwächer. */
  zeichneBoden(c: CanvasRenderingContext2D, gelaende: HTMLCanvasElement | null): void {
    if (!this.hell || !gelaende) return;
    const [bild, m] = this.mische;
    this.kopiereLicht(m);
    m.drawImage(this.oberflaeche(gelaende), 0, 0);
    m.globalCompositeOperation = 'source-over';
    this.darueber(c, bild, BODEN_LICHT);
  }

  /** Maske der Oberfläche: das Gelände, von dem nach unten verschobene Kopien abgezogen werden. */
  private oberflaeche(gelaende: HTMLCanvasElement): HTMLCanvasElement {
    const [bild, o] = this.boden;
    o.globalAlpha = 1;
    o.globalCompositeOperation = 'copy';
    o.drawImage(gelaende, 0, 0, this.b, this.h);
    const [klein, k] = this.nebel;
    k.globalAlpha = 1;
    k.globalCompositeOperation = 'copy';
    k.drawImage(bild, 0, 0);
    o.globalCompositeOperation = 'destination-out';
    o.globalAlpha = 0.45;
    for (const tief of TIEFE) o.drawImage(klein, 0, tief / TEILER);
    return bild;
  }

  /** Das gesammelte Licht nach m; was danach gezeichnet wird, lässt es nur dort stehen. */
  private kopiereLicht(m: CanvasRenderingContext2D): void {
    m.globalCompositeOperation = 'copy';
    m.drawImage(this.licht[0], 0, 0);
    m.globalCompositeOperation = 'destination-in';
  }

  private darueber(c: CanvasRenderingContext2D, bild: HTMLCanvasElement, staerke: number): void {
    c.save();
    c.globalCompositeOperation = 'lighter';
    c.globalAlpha = staerke;
    c.drawImage(bild, 0, 0, this.worldW, this.worldH);
    c.restore();
  }

  private sammle(welt: World, lavaHoehe: number): void {
    const [, l] = this.licht;
    const punkte = lichtpunkte(welt);
    this.hell = punkte.length > 0 || lavaHoehe > 0;
    l.setTransform(1, 0, 0, 1, 0, 0);
    l.globalAlpha = 1;
    l.clearRect(0, 0, this.b, this.h);
    if (!this.hell) return;
    l.setTransform(1 / TEILER, 0, 0, 1 / TEILER, 0, 0);
    l.globalCompositeOperation = 'lighter';
    if (lavaHoehe > 0) {
      const spiegel = this.worldH - lavaHoehe;
      const g = l.createLinearGradient(0, spiegel - 150, 0, spiegel);
      g.addColorStop(0, 'rgba(255, 110, 40, 0)');
      g.addColorStop(1, 'rgba(255, 110, 40, 0.6)');
      l.fillStyle = g;
      l.fillRect(0, spiegel - 150, this.worldW, 150);
    }
    for (const p of punkte) {
      l.globalAlpha = Math.min(1, p.staerke);
      l.drawImage(this.fleck(p.farbe), p.x - p.r, p.y - p.r, 2 * p.r, 2 * p.r);
    }
  }

  /** Weicher Lichtfleck einer Farbe, einmal gezeichnet und dann gestreckt. */
  private fleck(farbe: string): HTMLCanvasElement {
    let bild = this.flecken.get(farbe);
    if (!bild) {
      const n = 128;
      const [neu, c] = leinwand(n, n);
      const [r, g, b] = /^#[0-9a-f]{6}$/i.test(farbe) ? rgb(farbe) : [255, 255, 255];
      const daten = c.createImageData(n, n);
      for (let i = 0; i < n * n; i++) {
        const d = Math.hypot((i % n) + 0.5 - n / 2, Math.floor(i / n) + 0.5 - n / 2) / (n / 2);
        const hell = lichtAbfall(d);
        // ganz innen fast weiß, nach außen in der Farbe des Geschosses
        const weiss = 0.45 * hell ** 3;
        daten.data[i * 4] = r + (255 - r) * weiss;
        daten.data[i * 4 + 1] = g + (255 - g) * weiss;
        daten.data[i * 4 + 2] = b + (255 - b) * weiss;
        daten.data[i * 4 + 3] = 255 * hell;
      }
      c.putImageData(daten, 0, 0);
      this.flecken.set(farbe, (bild = neu));
    }
    return bild;
  }

  /** Nebelschwaden als Deckkraft: oben am Himmel dünn, zur Mitte hin dichter. */
  private baueSchwaden(): HTMLCanvasElement {
    const [bild, c] = leinwand(this.b, this.h);
    const daten = c.createImageData(this.b, this.h);
    const werte = nebelRauschen(this.b, this.h, Math.random);
    for (let y = 0; y < this.h; y++) {
      const hoehe = 0.35 + 0.65 * Math.min(1, (y / this.h) * 1.7);
      for (let x = 0; x < this.b; x++) {
        const w = Math.max(0, Math.min(1, (werte[y * this.b + x]! - 0.36) * 3));
        const o = (y * this.b + x) * 4;
        daten.data.fill(255, o, o + 3);
        daten.data[o + 3] = 255 * hoehe * (0.06 + 0.94 * w);
      }
    }
    c.putImageData(daten, 0, 0);
    // zweimal nebeneinander in einem Bild: beim Ziehen entsteht so keine Naht
    const [doppelt, d] = leinwand(2 * this.b, this.h);
    d.drawImage(bild, 0, 0);
    d.drawImage(bild, this.b, 0);
    return doppelt;
  }
}

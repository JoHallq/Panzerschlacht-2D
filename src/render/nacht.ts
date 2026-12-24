/**
 * Die Nacht (sim/umgebung.ts), reine Anzeige: Eine dunkle Ebene über der Szene, aus der
 * Lichtkreise ausgestanzt sind: um den eigenen Panzer, um Geschosse, Effekte, die Oberfläche der
 * Lava und kurz um Explosionen. Sie wird auf einem kleinen Canvas gebaut und hochgezogen, das
 * ist billig und macht die Ränder weich.
 */
import { SUB_ONE } from '../sim/projectile';
import { EXPLOSION_TICKS, type World } from '../sim/world';

/** Verkleinerung der dunklen Ebene gegenüber der Welt. */
const TEILER = 4;
/** Wie dunkel die Nacht ist (Deckkraft). */
const DUNKEL = 0.95;
export const LICHT_PANZER = 120;
export const LICHT_GESCHOSS = 85;
export const LICHT_EFFEKT = 70;
/** Explosionen erhellen das Vielfache ihres Radius, mindestens LICHT_EXPLOSION_MIN. */
export const LICHT_EXPLOSION = 4;
export const LICHT_EXPLOSION_MIN = 130;

/** Die Sichel am Himmel (render/background.ts) leuchtet selbst. */
const SICHEL: Licht = { x: 1250, y: 200, r: 110, staerke: 0.8 };
/** Warmer Schein um Geschosse: Radius in Pixeln. */
const SCHEIN = 34;

export interface Licht {
  x: number;
  y: number;
  r: number;
  /** 0 (aus) bis 1 (hell). */
  staerke: number;
}

/** Alle Lichtquellen; eigener ist die Stelle des eigenen Panzers (Turm), solange er lebt. */
export function lichter(welt: World, eigener: { x: number; y: number } | null): Licht[] {
  const out: Licht[] = [SICHEL];
  if (eigener) out.push({ x: eigener.x, y: eigener.y, r: LICHT_PANZER, staerke: 1 });
  for (const p of welt.projectiles) {
    if (p.wait > 0) continue;
    out.push({ x: p.x / SUB_ONE, y: p.y / SUB_ONE, r: LICHT_GESCHOSS, staerke: 1 });
  }
  for (const e of welt.effekte) out.push({ x: e.x, y: e.y, r: LICHT_EFFEKT, staerke: 0.8 });
  for (const e of welt.explosions) {
    const anteil = Math.min(1, Math.max(0, (welt.tick - e.tick) / EXPLOSION_TICKS));
    out.push({
      x: e.x,
      y: e.y,
      r: Math.max(LICHT_EXPLOSION_MIN, e.r * LICHT_EXPLOSION),
      staerke: 1 - anteil * anteil,
    });
  }
  return out;
}

/** Lichtschein um die Geschosse: im dunklen Himmel gäbe es sonst nichts zu beleuchten. */
function schein(c: CanvasRenderingContext2D, welt: World): void {
  c.save();
  c.globalCompositeOperation = 'lighter';
  for (const p of welt.projectiles) {
    if (p.wait > 0) continue;
    const x = p.x / SUB_ONE;
    const y = p.y / SUB_ONE;
    const g = c.createRadialGradient(x, y, 0, x, y, SCHEIN);
    g.addColorStop(0, 'rgba(255, 225, 140, 0.45)');
    g.addColorStop(1, 'rgba(255, 140, 60, 0)');
    c.fillStyle = g;
    c.fillRect(x - SCHEIN, y - SCHEIN, 2 * SCHEIN, 2 * SCHEIN);
  }
  c.restore();
}

export class Nacht {
  private ebene: HTMLCanvasElement | null = null;
  private stempel: HTMLCanvasElement | null = null;

  /** Weicher Lichtfleck, einmal gezeichnet und dann gestreckt. */
  private fleck(): HTMLCanvasElement {
    if (this.stempel) return this.stempel;
    const s = document.createElement('canvas');
    s.width = s.height = 128;
    const c = s.getContext('2d')!;
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(0,0,0,1)');
    g.addColorStop(0.5, 'rgba(0,0,0,0.8)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
    return (this.stempel = s);
  }

  /** lavaHoehe: angezeigter Spiegel, die Oberfläche leuchtet selbst. */
  zeichne(
    ziel: CanvasRenderingContext2D,
    welt: World,
    eigener: { x: number; y: number } | null,
    lavaHoehe = 0,
  ): void {
    const { width: b, height: h } = welt.terrain;
    this.ebene ??= document.createElement('canvas');
    if (this.ebene.width !== b / TEILER) {
      this.ebene.width = b / TEILER;
      this.ebene.height = h / TEILER;
    }
    const c = this.ebene.getContext('2d')!;
    c.setTransform(1 / TEILER, 0, 0, 1 / TEILER, 0, 0);
    c.globalCompositeOperation = 'source-over';
    c.globalAlpha = 1;
    c.clearRect(0, 0, b, h);
    c.fillStyle = `rgba(1, 2, 8, ${DUNKEL})`;
    c.fillRect(0, 0, b, h);
    c.globalCompositeOperation = 'destination-out';
    const fleck = this.fleck();
    for (const l of lichter(welt, eigener)) {
      c.globalAlpha = l.staerke;
      c.drawImage(fleck, l.x - l.r, l.y - l.r, 2 * l.r, 2 * l.r);
    }
    if (lavaHoehe > 0) {
      const spiegel = h - lavaHoehe;
      const g = c.createLinearGradient(0, spiegel - 70, 0, spiegel);
      g.addColorStop(0, 'rgba(0,0,0,0)');
      g.addColorStop(1, 'rgba(0,0,0,0.75)');
      c.globalAlpha = 1;
      c.fillStyle = g;
      c.fillRect(0, spiegel - 70, b, lavaHoehe + 70);
    }
    ziel.drawImage(this.ebene, 0, 0, b, h);
    schein(ziel, welt);
  }
}

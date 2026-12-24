/**
 * Partikel malen: einfache Formen ohne shadowBlur; Rauchwolke und Leuchthof sind vorgezeichnete
 * Bilder. Funken, Glut und Blitze addieren sich ('lighter') und wirken so wie Neonlicht.
 */
import type { Partikel } from './system';

const bilder = new Map<string, HTMLCanvasElement>();

function vorgezeichnet(
  schluessel: string,
  male: (g: CanvasRenderingContext2D, m: number) => void,
): HTMLCanvasElement {
  let bild = bilder.get(schluessel);
  if (bild) return bild;
  bild = document.createElement('canvas');
  bild.width = bild.height = 64;
  const g = bild.getContext('2d');
  if (g) male(g, 32);
  bilder.set(schluessel, bild);
  return bild;
}

/** Low-Poly-Wolke: zwei versetzte, unregelmäßige Vielecke. */
function wolke(farbe: string): HTMLCanvasElement {
  return vorgezeichnet(`wolke|${farbe}`, (g, m) => {
    g.fillStyle = farbe;
    const radien = [1, 0.8, 0.95, 0.75, 1, 0.85, 0.9, 0.7, 0.95];
    for (const [k, alpha] of [
      [1, 0.55],
      [0.65, 0.6],
    ] as const) {
      g.globalAlpha = alpha;
      g.beginPath();
      radien.forEach((r, i) => {
        const a = (i / radien.length) * Math.PI * 2 + (1 - k) * 3;
        const x = m + Math.cos(a) * r * k * (m - 1);
        const y = m + Math.sin(a) * r * k * (m - 1);
        if (i === 0) g.moveTo(x, y);
        else g.lineTo(x, y);
      });
      g.closePath();
      g.fill();
    }
  });
}

function hof(farbe: string): HTMLCanvasElement {
  return vorgezeichnet(`hof|${farbe}`, (g, m) => {
    const verlauf = g.createRadialGradient(m, m, 0, m, m, m);
    verlauf.addColorStop(0, farbe);
    verlauf.addColorStop(1, 'rgba(0, 0, 0, 0)');
    g.fillStyle = verlauf;
    g.fillRect(0, 0, m * 2, m * 2);
  });
}

/** Vieleck aus Punkten im Partikel-Koordinatensystem (gedreht um p.dreh). */
function vieleck(c: CanvasRenderingContext2D, p: Partikel, punkte: readonly number[]): void {
  const cos = Math.cos(p.dreh) * p.groesse;
  const sin = Math.sin(p.dreh) * p.groesse;
  c.beginPath();
  for (let i = 0; i < punkte.length; i += 2) {
    const x = p.x + punkte[i]! * cos - punkte[i + 1]! * sin;
    const y = p.y + punkte[i]! * sin + punkte[i + 1]! * cos;
    if (i === 0) c.moveTo(x, y);
    else c.lineTo(x, y);
  }
  c.closePath();
}

const DREIECK = [1, 0, -0.7, 0.8, -0.5, -0.7];
const PLATTE = [1, -0.35, 0.6, 0.55, -0.9, 0.4, -0.6, -0.55];
/** Mündungsblitz: lange Spitze in Schussrichtung, kurze Zacken zur Seite. */
const FLAMME = [
  2.2, 0, 0.6, 0.22, 0.7, 0.8, 0.15, 0.3, -0.25, 0, 0.15, -0.3, 0.7, -0.8, 0.6, -0.22,
];
const KERN = [1.2, 0, 0.3, 0.3, -0.1, 0, 0.3, -0.3];

function bild(c: CanvasRenderingContext2D, b: HTMLCanvasElement, x: number, y: number, r: number) {
  c.drawImage(b, x - r, y - r, r * 2, r * 2);
}

function zeichne(c: CanvasRenderingContext2D, p: Partikel, t: number): void {
  const rest = 1 - t;
  switch (p.art) {
    case 'rauch':
      c.globalAlpha = 0.5 * rest * Math.min(1, t * 6);
      bild(c, wolke(p.farbe), p.x, p.y, p.groesse * (0.7 + 1.1 * t));
      break;
    case 'splitter':
      c.globalAlpha = Math.min(1, rest * 3);
      c.fillStyle = p.farbe;
      vieleck(c, p, DREIECK);
      c.fill();
      break;
    case 'truemmer':
      c.globalAlpha = Math.min(1, rest * 3);
      c.fillStyle = p.farbe;
      c.strokeStyle = '#15131f';
      c.lineWidth = 1;
      vieleck(c, p, PLATTE);
      c.fill();
      c.stroke();
      break;
    case 'funke':
      c.globalAlpha = Math.min(1, rest * 1.8);
      c.strokeStyle = p.farbe;
      c.lineWidth = p.groesse * (0.5 + 0.5 * rest);
      c.beginPath();
      c.moveTo(p.x, p.y);
      c.lineTo(p.x - p.vx * 0.035, p.y - p.vy * 0.035);
      c.stroke();
      break;
    case 'oval':
      c.globalAlpha = Math.min(1, rest * 1.6);
      c.fillStyle = p.farbe;
      c.beginPath();
      c.ellipse(p.x, p.y, p.groesse, p.groesse * 0.45, p.dreh, 0, Math.PI * 2);
      c.fill();
      break;
    case 'glut':
      c.globalAlpha = Math.min(1, rest * 2);
      bild(c, hof(p.farbe), p.x, p.y, p.groesse * 2.6);
      c.fillStyle = p.farbe;
      c.fillRect(p.x - p.groesse / 2, p.y - p.groesse / 2, p.groesse, p.groesse);
      break;
    case 'blitz':
      c.globalAlpha = rest * 0.7;
      bild(c, hof(p.farbe), p.x, p.y, p.groesse * 2);
      c.globalAlpha = Math.min(1, rest * 1.6);
      c.fillStyle = p.farbe;
      vieleck(c, p, FLAMME);
      c.fill();
      c.fillStyle = '#ffffff';
      vieleck(c, p, KERN);
      c.fill();
      break;
    case 'kreuz': {
      const k = p.groesse;
      const d = k * 0.34;
      c.globalAlpha = Math.min(1, rest * 2.5);
      c.fillStyle = p.farbe;
      c.fillRect(p.x - k, p.y - d, k * 2, d * 2);
      c.fillRect(p.x - d, p.y - k, d * 2, k * 2);
      break;
    }
  }
}

const LEUCHTEND = new Set<Partikel['art']>(['funke', 'glut', 'blitz', 'oval']);

/** hinten: nur der Rauch (unter Geschossen und Explosionen), sonst alles andere darüber. */
export function zeichnePartikel(
  c: CanvasRenderingContext2D,
  liste: readonly Partikel[],
  hinten: boolean,
): void {
  c.save();
  c.lineCap = 'round';
  let licht = false;
  for (const p of liste) {
    if (p.dauer <= 0 || p.alter < 0 || (p.art === 'rauch') !== hinten) continue;
    if (LEUCHTEND.has(p.art) !== licht) {
      licht = !licht;
      c.globalCompositeOperation = licht ? 'lighter' : 'source-over';
    }
    zeichne(c, p, Math.min(1, p.alter / p.dauer));
  }
  c.restore();
}

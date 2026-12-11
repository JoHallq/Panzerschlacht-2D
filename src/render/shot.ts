import { NEON, leuchten } from './neon';

/**
 * Spur des letzten eigenen Schusses: grau gestrichelt, bleibt stehen, bis man erneut schießt.
 * punkte: x0, y0, x1, y1, … in Pixeln. ende: aktuelle Position des Geschosses, solange es fliegt.
 */
export const SPUR_FARBE = '#b8c0cc';

export function zeichneSpur(
  c: CanvasRenderingContext2D,
  punkte: readonly number[],
  ende?: { x: number; y: number },
): void {
  if (punkte.length < 4 && !ende) return;
  const pfad = (): void => {
    c.beginPath();
    c.moveTo(punkte[0]! + 0.5, punkte[1]! + 0.5);
    for (let i = 2; i < punkte.length; i += 2) c.lineTo(punkte[i]! + 0.5, punkte[i + 1]! + 0.5);
    if (ende) c.lineTo(ende.x, ende.y);
  };
  // grau und ohne Leuchten: Orientierung, aber nicht im Vordergrund
  c.save();
  c.strokeStyle = SPUR_FARBE;
  c.lineWidth = 1.2;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.setLineDash([2, 7]);
  c.globalAlpha = 0.4;
  pfad();
  c.stroke();
  c.restore();
}

/** Halbe Größe des vorgezeichneten Geschoss-Bilds (Leuchten eingeschlossen), in Welteinheiten. */
const GESCHOSS_R = 9;
/** Vorgezeichnetes Geschoss je Maßstab: drawImage ist viel billiger als shadowBlur pro Geschoss. */
const geschossBilder = new Map<number, HTMLCanvasElement>();

function geschossBild(k: number): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const schluessel = Math.round(k * 100) / 100;
  let bild = geschossBilder.get(schluessel);
  if (bild) return bild;
  bild = document.createElement('canvas');
  const px = Math.ceil(GESCHOSS_R * 2 * schluessel);
  bild.width = bild.height = px;
  const g = bild.getContext('2d');
  if (!g) return null;
  const m = px / 2;
  const s = px / (GESCHOSS_R * 2);
  // Leuchten als weicher Verlauf, dann gelber Punkt und weißer Kern
  const hof = g.createRadialGradient(m, m, 0, m, m, m);
  hof.addColorStop(0, 'rgba(255, 225, 77, 0.85)');
  hof.addColorStop(0.35, 'rgba(255, 225, 77, 0.35)');
  hof.addColorStop(1, 'rgba(255, 225, 77, 0)');
  g.fillStyle = hof;
  g.fillRect(0, 0, px, px);
  g.fillStyle = NEON.gelb;
  g.beginPath();
  g.arc(m, m, 3 * s, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#ffffff';
  g.beginPath();
  g.arc(m, m, 1.6 * s, 0, Math.PI * 2);
  g.fill();
  if (geschossBilder.size > 8) geschossBilder.clear();
  geschossBilder.set(schluessel, bild);
  return bild;
}

/** Geschoss im Flug: kleiner leuchtender Punkt. */
export function zeichneGeschoss(c: CanvasRenderingContext2D, x: number, y: number): void {
  const bild = geschossBild(c.getTransform().a);
  if (bild) {
    c.drawImage(bild, x - GESCHOSS_R, y - GESCHOSS_R, GESCHOSS_R * 2, GESCHOSS_R * 2);
    return;
  }
  const punkt = (): void => {
    c.beginPath();
    c.arc(x, y, 3, 0, Math.PI * 2);
    c.fill();
  };
  c.save();
  c.fillStyle = NEON.gelb;
  leuchten(c, NEON.gelb, 8, punkt);
  c.fillStyle = '#ffffff';
  c.beginPath();
  c.arc(x, y, 1.6, 0, Math.PI * 2);
  c.fill();
  c.restore();
}

/** Explosion: Blitz und sich ausbreitender Ring. anteil läuft von 0 (Beginn) bis 1 (vorbei). */
export function zeichneExplosion(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  anteil: number,
): void {
  const a = Math.max(0, Math.min(1, anteil));
  c.save();
  // Blitz in den ersten Ticks
  if (a < 0.35) {
    const blitz = c.createRadialGradient(x, y, 0, x, y, r);
    const s = 1 - a / 0.35;
    blitz.addColorStop(0, `rgba(255, 255, 255, ${0.9 * s})`);
    blitz.addColorStop(0.4, `rgba(255, 225, 77, ${0.6 * s})`);
    blitz.addColorStop(1, 'rgba(255, 61, 139, 0)');
    c.fillStyle = blitz;
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fill();
  }
  // Ring, der bis zum Radius wächst und verblasst: zeigt, wie weit der Schaden reicht
  const ring = (): void => {
    c.beginPath();
    c.arc(x, y, r * (0.5 + 0.5 * Math.sqrt(a)), 0, Math.PI * 2);
    c.stroke();
  };
  // Leuchten ohne shadowBlur (teuer bei vielen Explosionen): breiter, blasser Strich darunter
  c.strokeStyle = NEON.pink;
  c.globalAlpha = (1 - a) * 0.25;
  c.lineWidth = 8;
  ring();
  c.globalAlpha = 1 - a;
  c.lineWidth = 2;
  ring();
  c.restore();
}

/** Kleine Lebensleiste über einem Panzer. anteil: 0 bis 1. */
export function zeichneLeben(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  anteil: number,
  farbe: string,
): void {
  const b = 30;
  const h = 4;
  const a = Math.max(0, Math.min(1, anteil));
  c.save();
  c.fillStyle = 'rgba(2, 3, 10, 0.7)';
  c.fillRect(x - b / 2 - 1, y - 1, b + 2, h + 2);
  c.fillStyle = farbe;
  c.fillRect(x - b / 2, y, b * a, h);
  c.restore();
}

/**
 * Randwand leuchtet kurz auf, wo ein Geschoss abgeprallt ist: ein senkrechtes Stück am Rand,
 * oben nicht über die Wandkante hinaus. anteil läuft von 0 (Abprall) bis 1 (vorbei).
 */
export function zeichneWandblitz(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  oberkante: number,
  anteil: number,
): void {
  const a = 1 - Math.max(0, Math.min(1, anteil));
  if (a <= 0) return;
  const halb = 60;
  const y0 = Math.max(oberkante, y - halb);
  const y1 = y + halb;
  if (y1 <= y0) return;
  c.save();
  const verlauf = c.createLinearGradient(0, y0, 0, y1);
  verlauf.addColorStop(0, 'rgba(180, 92, 255, 0)');
  verlauf.addColorStop(Math.min(1, Math.max(0, (y - y0) / (y1 - y0))), `rgba(180, 92, 255, ${a})`);
  verlauf.addColorStop(1, 'rgba(180, 92, 255, 0)');
  c.strokeStyle = verlauf;
  c.lineWidth = 5;
  c.lineCap = 'butt';
  const strich = (): void => {
    c.beginPath();
    c.moveTo(x, y0);
    c.lineTo(x, y1);
    c.stroke();
  };
  leuchten(c, NEON.violett, 10, strich);
  strich();
  c.restore();
}

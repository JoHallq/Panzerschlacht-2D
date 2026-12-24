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

/** Zackiger Stern aus geraden Kanten; die Länge der Zacken wechselt. */
function zacken(c: CanvasRenderingContext2D, x: number, y: number, r: number, dreh: number): void {
  c.beginPath();
  for (let i = 0; i < 18; i++) {
    const rr = r * (i % 2 === 1 ? 0.55 : i % 4 === 0 ? 1 : 0.8);
    const w = dreh + (i * Math.PI) / 9;
    c.lineTo(x + Math.cos(w) * rr, y + Math.sin(w) * rr);
  }
  c.closePath();
}

/**
 * Explosion: Schein, zackiger Feuerkern und Ring bis zum Schadensradius. anteil läuft von 0
 * (Beginn) bis 1 (vorbei). Funken, Brocken und Rauch kommen aus render/partikel.
 */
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
  if (a < 0.4) {
    const s = 1 - a / 0.4;
    const blitz = c.createRadialGradient(x, y, 0, x, y, r);
    blitz.addColorStop(0, `rgba(255, 255, 255, ${0.8 * s})`);
    blitz.addColorStop(0.4, `rgba(255, 225, 77, ${0.45 * s})`);
    blitz.addColorStop(1, 'rgba(255, 61, 139, 0)');
    c.fillStyle = blitz;
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fill();
    // Feuerkern: außen orange, innen gelb und weiß, jede Explosion anders gedreht
    const dreh = (x * 7 + y * 13) % 6.28;
    const k = r * (0.45 + 0.45 * Math.sqrt(a / 0.4));
    const schichten = [
      ['#ff7a2a', 1],
      [NEON.gelb, 0.68 * (0.4 + 0.6 * s)],
      ['#ffffff', 0.4 * s],
    ] as const;
    c.globalAlpha = Math.min(1, s * 1.4);
    schichten.forEach(([farbe, teil], i) => {
      c.fillStyle = farbe;
      zacken(c, x, y, k * teil, dreh + i * 0.35);
      c.fill();
    });
  }
  // Ring, der rasch bis zum Radius wächst und dort verblasst: zeigt, wie weit der Schaden reicht
  const ring = (): void => {
    c.beginPath();
    c.arc(x, y, r * (0.5 + 0.5 * Math.min(1, Math.sqrt(a / 0.45))), 0, Math.PI * 2);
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

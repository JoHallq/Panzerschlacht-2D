/** Zeichen des Boss-Punkts auf der Weltkarte (Etappe 4, Welle 3): Zackenkranz und Krone. */

/** Radius des Boss-Punkts; die normalen sind 24. */
export const BOSS_R = 36;

/** Die Krone im Boss-Punkt, als Polygon um (x, y). */
export function zeichneKrone(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  farbe: string,
): void {
  const pts: [number, number][] = [
    [-15, 9],
    [-15, -7],
    [-7.5, 0],
    [0, -12],
    [7.5, 0],
    [15, -7],
    [15, 9],
  ];
  c.save();
  c.beginPath();
  pts.forEach(([px, py], i) => (i === 0 ? c.moveTo(x + px, y + py) : c.lineTo(x + px, y + py)));
  c.closePath();
  c.fillStyle = farbe;
  c.fill();
  c.restore();
}

/** Umriss des Boss-Punkts: ein Zackenkranz statt eines Kreises. */
export function zackenPfad(c: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  c.beginPath();
  for (let i = 0; i < 16; i++) {
    const w = (i / 16) * Math.PI * 2 - Math.PI / 2;
    const rr = i % 2 === 0 ? r + 6 : r - 3;
    if (i === 0) c.moveTo(x + Math.cos(w) * rr, y + Math.sin(w) * rr);
    else c.lineTo(x + Math.cos(w) * rr, y + Math.sin(w) * rr);
  }
  c.closePath();
}

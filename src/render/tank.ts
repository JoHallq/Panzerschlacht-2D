import type { Terrain } from '../sim/terrain';

/** Was die Darstellung für einen Panzer braucht. Pixel und Bogenmaß, die Simulation liefert es später. */
export interface PanzerAnsicht {
  /** Mitte der Kette am Boden. */
  x: number;
  y: number;
  /** Neigung des Rumpfs in Bogenmaß, positiv = im Uhrzeigersinn (rechts tiefer). */
  neigung: number;
  /** Rohrwinkel in der Welt, Bogenmaß: 0 = rechts, PI/2 = oben. */
  rohrWinkel: number;
  seite: 'self' | 'team' | 'enemy';
  /** 1 = Turm schaut nach rechts, -1 = nach links. */
  blick: 1 | -1;
}

export const PANZER_FARBEN = {
  self: '#3f7fc4',
  team: '#6cc4e8',
  enemy: '#c8453a',
} as const;

const KONTUR = '#15131f';
/** Der Rumpf in der Vorlage ist 41 breit, gewünscht sind etwa 29. */
const MASSSTAB = 0.7;
const ROHR_LAENGE = 15;
/** Drehpunkt des Rohrs relativ zur Kettenmitte, in Vorlagen-Einheiten. */
// in der Turmmitte: so springt beim Umdrehen des Turms (über 90°) weder Rohr noch Zielkreis
const ROHR_X = 0;
const ROHR_Y = -18;

type P = [number, number];

function pfad(c: CanvasRenderingContext2D, pts: P[]): void {
  c.beginPath();
  pts.forEach(([x, y], i) => (i === 0 ? c.moveTo(x, y) : c.lineTo(x, y)));
  c.closePath();
}

/** Neigung aus der Oberfläche links und rechts neben dem Panzer schätzen (Bogenmaß). */
export function hangNeigung(terrain: Terrain, x: number, halbBreite = 10): number {
  const xl = Math.max(0, Math.round(x - halbBreite));
  const xr = Math.min(terrain.width - 1, Math.round(x + halbBreite));
  if (xr <= xl) return 0;
  return Math.atan2(terrain.surfaceY(xr) - terrain.surfaceY(xl), xr - xl);
}

/** Drehpunkt des Rohrs auf dem Turm in Weltkoordinaten (Mitte der Zielanzeige). */
export function rohrDrehpunkt(t: PanzerAnsicht): { x: number; y: number } {
  const px = ROHR_X * t.blick * MASSSTAB;
  const py = ROHR_Y * MASSSTAB;
  const cos = Math.cos(t.neigung);
  const sin = Math.sin(t.neigung);
  return { x: t.x + px * cos - py * sin, y: t.y + px * sin + py * cos };
}

/** Wo das Rohr endet (Mündung) in Weltkoordinaten. */
export function muendung(t: PanzerAnsicht): { x: number; y: number } {
  const { x: wx, y: wy } = rohrDrehpunkt(t);
  return {
    x: wx + Math.cos(t.rohrWinkel) * ROHR_LAENGE,
    y: wy - Math.sin(t.rohrWinkel) * ROHR_LAENGE,
  };
}

/** Zeichnet einen Panzer als flache, eckige Polygone. Kein Leuchten. */
export function zeichnePanzer(c: CanvasRenderingContext2D, t: PanzerAnsicht): void {
  const f = t.blick;
  const farbe = PANZER_FARBEN[t.seite];
  const cos = Math.cos(t.neigung);
  const sin = Math.sin(t.neigung);

  // Rohr zuerst, in Weltwinkel, vom Drehpunkt auf dem geneigten Turm
  const px = ROHR_X * f * MASSSTAB;
  const py = ROHR_Y * MASSSTAB;
  const wx = t.x + px * cos - py * sin;
  const wy = t.y + px * sin + py * cos;
  c.save();
  c.strokeStyle = KONTUR;
  c.lineWidth = 2.5;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(wx, wy);
  c.lineTo(wx + Math.cos(t.rohrWinkel) * ROHR_LAENGE, wy - Math.sin(t.rohrWinkel) * ROHR_LAENGE);
  c.stroke();
  c.restore();

  // Rumpf und Turm, geneigt
  c.save();
  c.translate(t.x, t.y);
  c.rotate(t.neigung);
  c.scale(MASSSTAB, MASSSTAB);
  c.lineJoin = 'miter';
  c.strokeStyle = KONTUR;
  c.fillStyle = farbe;
  c.lineWidth = 1.8;
  const hull: P[] = [
    [-20 * f, -2],
    [-15 * f, -12],
    [15 * f, -12],
    [21 * f, -2],
    [16 * f, 3],
    [-16 * f, 3],
  ];
  const turm: P[] = [
    [-9 * f, -12],
    [-6 * f, -21],
    [6 * f, -22],
    [10 * f, -12],
  ];
  pfad(c, turm);
  c.fill();
  c.stroke();
  pfad(c, hull);
  c.fill();
  c.stroke();

  // dezente helle Linien: Kettenschürze und Rumpfkante
  c.strokeStyle = '#ffffff';
  c.globalAlpha = 0.35;
  c.lineWidth = 1.2;
  c.beginPath();
  c.moveTo(-15 * f, -12);
  c.lineTo(0, -2);
  c.lineTo(15 * f, -12);
  c.moveTo(-16 * f, 3);
  c.lineTo(-10 * f, -2);
  c.moveTo(16 * f, 3);
  c.lineTo(10 * f, -2);
  c.stroke();
  c.restore();
}

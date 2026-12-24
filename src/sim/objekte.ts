/**
 * Map-Objekte in der Luft (2.9, 2.10, 2.13): Bumper, x2-/x3-Felder und Portale; dazu die
 * Versorgungskisten (Regeln in kisten.ts).
 * Zustand und Flugregeln; die Platzierung steht in objektePlatz.ts.
 *
 * Alles in ganzen Pixeln und ganzen Zahlen, ohne Zufall im Flug. Geschosse lesen die Objekte nur:
 * Der Merker „Portal verlassen“ liegt im Geschoss (p.st), nicht im Objekt. Der Bot rechnet
 * Schüsse deshalb mit denselben Objekten voraus, ohne etwas zu verändern.
 */
import type { Hasher } from './hash';
import { addKistenToHash, kopiereKiste, type Kiste } from './kisten';
import type { Projectile } from './projectile';
import { TRICK_PORTAL, markiere } from './trickshot';
import { SUB_ONE } from './projectile';

/** Bumper: Strich von (x, y) nach (x2, y2) oder Kreis um (x, y) mit Radius r (x2, y2 dann 0). */
export interface Bumper {
  art: 'strich' | 'kreis';
  x: number;
  y: number;
  x2: number;
  y2: number;
  r: number;
}

/** x2-Feld (rund) oder x3-Feld (Raute) mit Mitte (x, y) und Radius r; hält eine Runde. */
export interface Feld {
  id: number;
  faktor: 2 | 3;
  x: number;
  y: number;
  r: number;
}

/** Ein Ende eines Portalpaars: Portal (paar, 0) und (paar, 1) gehören zusammen. */
export interface Portal {
  paar: number;
  ende: 0 | 1;
  x: number;
  y: number;
  r: number;
}

/** Was im Match vorkommt (Game Creator). */
export interface ObjekteOptionen {
  bumper: boolean;
  felder: boolean;
  portale: boolean;
  kisten: boolean;
}

export interface Objekte {
  optionen: ObjekteOptionen;
  bumper: Bumper[];
  felder: Feld[];
  portale: Portal[];
  /** Versorgungskisten: bleiben, bis jemand sie holt. */
  kisten: Kiste[];
  /** Zähler für die ids neuer Felder und Kisten. */
  naechsteId: number;
}

/** Halbe Dicke eines Bumper-Strichs in Pixeln (Treffer- und Zeichenbreite). */
export const STRICH_HALB = 3;
/** Beim Abprallen am Bumper bleibt so viel Tempo übrig (Zähler/Nenner). */
const PRALL_NUM = 9;
const PRALL_DEN = 10;
/** Merker im Geschoss: Index des Portals + 1, das es gerade verlassen hat (0 = keins). */
const PORTAL_MERKER = 'portal.drin';

export const KEINE_OBJEKTE: ObjekteOptionen = {
  bumper: false,
  felder: false,
  portale: false,
  kisten: false,
};

export function neueObjekte(optionen: Partial<ObjekteOptionen> = {}): Objekte {
  return {
    optionen: { ...KEINE_OBJEKTE, ...optionen },
    bumper: [],
    felder: [],
    portale: [],
    kisten: [],
    naechsteId: 1,
  };
}

/** Tiefe Kopie (Speichern und Laden). */
export function kopiere(o: Objekte): Objekte {
  return {
    optionen: { ...o.optionen },
    bumper: o.bumper.map((b) => ({ ...b })),
    felder: o.felder.map((f) => ({ ...f })),
    portale: o.portale.map((p) => ({ ...p })),
    kisten: o.kisten.map(kopiereKiste),
    naechsteId: o.naechsteId,
  };
}

export function addObjekteToHash(o: Objekte, h: Hasher): void {
  h.bool(o.optionen.bumper).bool(o.optionen.felder).bool(o.optionen.portale);
  h.bool(o.optionen.kisten).int(o.naechsteId);
  h.int(o.bumper.length);
  for (const b of o.bumper) h.string(b.art).int(b.x).int(b.y).int(b.x2).int(b.y2).int(b.r);
  h.int(o.felder.length);
  for (const f of o.felder) h.int(f.id).int(f.faktor).int(f.x).int(f.y).int(f.r);
  h.int(o.portale.length);
  for (const p of o.portale) h.int(p.paar).int(p.ende).int(p.x).int(p.y).int(p.r);
  addKistenToHash(o.kisten, h);
}

/** Liegt der Punkt (x, y) im Feld? x2 ist rund, x3 eine Raute. */
export function imFeld(f: Feld, x: number, y: number): boolean {
  const dx = x - f.x;
  const dy = y - f.y;
  return f.faktor === 2 ? dx * dx + dy * dy <= f.r * f.r : Math.abs(dx) + Math.abs(dy) <= f.r;
}

/**
 * Normale (zeigt von der Fläche weg) des Bumpers b für einen Punkt (x, y), wenn er getroffen
 * ist, sonst null. (px, py) ist der Punkt im letzten Schritt davor; von dort kommt das Geschoss,
 * also liegt die Normale auf seiner Seite.
 */
export function bumperNormale(
  b: Bumper,
  x: number,
  y: number,
  px: number,
  py: number,
): { nx: number; ny: number } | null {
  if (b.art === 'kreis') {
    const dx = x - b.x;
    const dy = y - b.y;
    if (dx * dx + dy * dy > b.r * b.r) return null;
    const ax = px - b.x;
    const ay = py - b.y;
    const innen = ax * ax + ay * ay <= b.r * b.r;
    // kam es von innen (steckte schon drin), zählt der jetzige Punkt
    return von(innen ? dx : ax, innen ? dy : ay);
  }
  const ex = b.x2 - b.x;
  const ey = b.y2 - b.y;
  const l2 = ex * ex + ey * ey;
  const wx = x - b.x;
  const wy = y - b.y;
  const t = Math.min(l2, Math.max(0, wx * ex + wy * ey));
  const sx = wx * l2 - ex * t;
  const sy = wy * l2 - ey * t;
  if (sx * sx + sy * sy > STRICH_HALB * STRICH_HALB * l2 * l2) return null;
  if (t > 0 && t < l2) {
    // Fläche des Strichs: Senkrechte, auf der Seite des vorherigen Punktes
    const seite = (px - b.x) * ey - (py - b.y) * ex;
    return seite >= 0 ? { nx: ey, ny: -ex } : { nx: -ey, ny: ex };
  }
  // Kappe am Ende: von der Spitze weg
  const spitze = t === 0 ? { x: b.x, y: b.y } : { x: b.x2, y: b.y2 };
  return von(px - spitze.x, py - spitze.y);
}

function von(nx: number, ny: number): { nx: number; ny: number } {
  return nx === 0 && ny === 0 ? { nx: 0, ny: -1 } : { nx, ny };
}

/** Spiegelt die Geschwindigkeit an der Normale (nur wenn es auf die Fläche zufliegt) und bremst leicht. */
export function abprallen(p: Projectile, nx: number, ny: number): boolean {
  const dot = p.vx * nx + p.vy * ny;
  if (dot >= 0) return false;
  const n2 = nx * nx + ny * ny;
  p.vx -= Math.trunc((2 * dot * nx) / n2);
  p.vy -= Math.trunc((2 * dot * ny) / n2);
  p.vx = Math.trunc((p.vx * PRALL_NUM) / PRALL_DEN);
  p.vy = Math.trunc((p.vy * PRALL_NUM) / PRALL_DEN);
  return true;
}

function pixel(v: number): number {
  return Math.floor(v / SUB_ONE);
}

/**
 * Ein Pixel-Schritt des Geschosses gegen die Objekte; p ist schon um (dx, dy) weiter.
 * Gibt 'prall' zurück, wenn es an einem Bumper abgeprallt ist (dann steht es wieder auf dem
 * letzten freien Punkt und der Aufrufer beendet den Tick). Felder und Portale wirken im Vorbeigehen.
 */
export function objekteSchritt(
  p: Projectile,
  o: Objekte,
  dx: number,
  dy: number,
): 'prall' | undefined {
  const x = pixel(p.x);
  const y = pixel(p.y);
  const px = pixel(p.x - dx);
  const py = pixel(p.y - dy);
  for (const b of o.bumper) {
    const n = bumperNormale(b, x, y, px, py);
    if (n && abprallen(p, n.nx, n.ny)) {
      p.x -= dx;
      p.y -= dy;
      return 'prall';
    }
  }
  // x2 und x3 stapeln nicht: Es zählt das stärkste Feld, durch das das Geschoss fliegt
  for (const f of o.felder) if (f.faktor > p.boost && imFeld(f, x, y)) p.boost = f.faktor;
  portalSchritt(p, o, x, y);
  return undefined;
}

/** Portal: Wer hineinfliegt, tritt mit gleicher Geschwindigkeit am anderen Ende aus. */
function portalSchritt(p: Projectile, o: Objekte, x: number, y: number): void {
  const drin = p.st[PORTAL_MERKER] ?? 0;
  const innen = (q: Portal): boolean => (x - q.x) ** 2 + (y - q.y) ** 2 <= q.r * q.r;
  if (drin > 0) {
    // erst wieder durchlässig, wenn es das Austrittsportal verlassen hat
    const q = o.portale[drin - 1];
    if (!q || !innen(q)) p.st[PORTAL_MERKER] = 0;
    return;
  }
  for (let i = 0; i < o.portale.length; i++) {
    const q = o.portale[i]!;
    if (!innen(q)) continue;
    const j = o.portale.findIndex((z) => z.paar === q.paar && z.ende !== q.ende);
    if (j < 0) return;
    const ziel = o.portale[j]!;
    p.x = ziel.x * SUB_ONE + SUB_ONE / 2;
    p.y = ziel.y * SUB_ONE + SUB_ONE / 2;
    p.st[PORTAL_MERKER] = j + 1;
    markiere(p, TRICK_PORTAL);
    p.trail.push(x, y, ziel.x, ziel.y);
    return;
  }
}

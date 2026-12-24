import { SCHRIFT, UI } from './stil';
import { NEON, leuchten } from './neon';
import { rohrDrehpunkt, type PanzerAnsicht } from './tank';

/** Radius des Zielkreises in Welteinheiten: so lang ist der Kegel bei voller Kraft. */
export const ZIEL_RADIUS = 270;
/** Halber Öffnungswinkel des Kegels. */
const KEGEL_HALB = (5 * Math.PI) / 180;

export interface Zielwerte {
  /** Winkel in Grad von 0 bis unter 360: 0 = rechts, 90 = oben, 180 = links, 270 = unten. */
  winkel: number;
  /** Kraft von 0 bis 100. */
  kraft: number;
}

/**
 * Zielanzeige: Kreis um den Turm, darin ein Kegel. Richtung = Winkel, Länge = Kraft.
 * Der Kreis zeigt die volle Kraft, damit man die Stärke auf einen Blick abschätzen kann.
 * vorher: Stellung beim letzten eigenen Schuss, als ausgegrauter Kegel darunter.
 */
export function zeichneZielanzeige(
  c: CanvasRenderingContext2D,
  t: PanzerAnsicht,
  ziel: Zielwerte,
  vorher?: Zielwerte,
): void {
  const m = rohrDrehpunkt(t);
  const a = (ziel.winkel * Math.PI) / 180;
  const laenge = Math.max(10, (ZIEL_RADIUS * ziel.kraft) / 100);
  // Canvas-Winkel laufen im Uhrzeigersinn, Spielwinkel gegen den Uhrzeigersinn
  const ca = -a;

  const kreis = (): void => {
    c.beginPath();
    c.arc(m.x, m.y, ZIEL_RADIUS, 0, Math.PI * 2);
    c.stroke();
  };
  const kegel = (): void => {
    c.beginPath();
    c.moveTo(m.x, m.y);
    c.arc(m.x, m.y, laenge, ca - KEGEL_HALB, ca + KEGEL_HALB);
    c.closePath();
  };

  c.save();
  // Kreis: dünn, leicht gefüllt, mit Teilstrichen alle 15°
  c.fillStyle = 'rgba(42, 245, 255, 0.05)';
  c.beginPath();
  c.arc(m.x, m.y, ZIEL_RADIUS, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = NEON.cyan;
  c.globalAlpha = 0.55;
  c.lineWidth = 1.2;
  leuchten(c, NEON.cyan, 4, kreis, 1);
  kreis();
  c.beginPath();
  for (let g = 0; g < 360; g += 15) {
    const w = (g * Math.PI) / 180;
    const innen = g % 45 === 0 ? ZIEL_RADIUS - 16 : ZIEL_RADIUS - 8;
    c.moveTo(m.x + Math.cos(w) * innen, m.y - Math.sin(w) * innen);
    c.lineTo(m.x + Math.cos(w) * ZIEL_RADIUS, m.y - Math.sin(w) * ZIEL_RADIUS);
  }
  c.stroke();

  // Letzte Schussstellung: grauer Kegel ohne Leuchten, damit man nachjustieren kann
  if (vorher) {
    const va = -(vorher.winkel * Math.PI) / 180;
    const vl = Math.max(10, (ZIEL_RADIUS * vorher.kraft) / 100);
    c.globalAlpha = 1;
    c.beginPath();
    c.moveTo(m.x, m.y);
    c.arc(m.x, m.y, vl, va - KEGEL_HALB, va + KEGEL_HALB);
    c.closePath();
    c.fillStyle = 'rgba(200, 210, 225, 0.16)';
    c.fill();
    c.strokeStyle = 'rgba(200, 210, 225, 0.45)';
    c.lineWidth = 1.2;
    c.stroke();
  }

  // Kegel: Verlauf von innen nach außen, leuchtende Kante
  c.globalAlpha = 1;
  const verlauf = c.createRadialGradient(m.x, m.y, 0, m.x, m.y, laenge);
  verlauf.addColorStop(0, 'rgba(42, 245, 255, 0.05)');
  verlauf.addColorStop(1, 'rgba(42, 245, 255, 0.55)');
  c.fillStyle = verlauf;
  kegel();
  c.fill();
  c.strokeStyle = NEON.cyan;
  c.lineWidth = 1.6;
  c.lineJoin = 'miter';
  leuchten(c, NEON.cyan, 6, () => {
    kegel();
    c.stroke();
  });
  kegel();
  c.stroke();

  // Mittelstrich für genaues Zielen: hell bis zur Kegelspitze, schwach weiter bis zum Kreis
  const ex = Math.cos(a);
  const ey = -Math.sin(a);
  c.lineCap = 'round';
  c.strokeStyle = '#ffffff';
  c.lineWidth = 1.2;
  c.globalAlpha = 0.9;
  c.beginPath();
  c.moveTo(m.x, m.y);
  c.lineTo(m.x + ex * laenge, m.y + ey * laenge);
  c.stroke();
  if (laenge < ZIEL_RADIUS) {
    c.globalAlpha = 0.3;
    c.setLineDash([3, 5]);
    c.beginPath();
    c.moveTo(m.x + ex * laenge, m.y + ey * laenge);
    c.lineTo(m.x + ex * ZIEL_RADIUS, m.y + ey * ZIEL_RADIUS);
    c.stroke();
    c.setLineDash([]);
  }
  c.globalAlpha = 1;

  // Werte außerhalb des Kreises, gegenüber vom Kegel auf derselben Seite oben
  const text = `${winkelText(ziel.winkel)}  ·  ${Math.round(ziel.kraft)}`;
  c.font = `800 14px ${SCHRIFT}`;
  c.textAlign = 'center';
  c.textBaseline = 'bottom';
  c.fillStyle = UI.akzent;
  const ty = m.y - ZIEL_RADIUS - 8;
  c.fillText(text, m.x, ty);
  c.restore();
}

/** Zielwerte aus einem Punkt in der Welt (z. B. Maus): Richtung = Winkel, Abstand = Kraft. */
export function zielAusPunkt(t: PanzerAnsicht, x: number, y: number): Zielwerte {
  const m = rohrDrehpunkt(t);
  const dx = x - m.x;
  const dy = m.y - y;
  // alle Richtungen erlaubt, auch nach unten: manche Geschosse müssen durch den Boden
  let winkel = (Math.atan2(dy, dx) * 180) / Math.PI;
  if (winkel < 0) winkel += 360;
  const kraft = Math.min(100, (Math.hypot(dx, dy) / ZIEL_RADIUS) * 100);
  return { winkel: normWinkel(winkel), kraft: Math.round(kraft) };
}

/** Feinster Schritt beim Zielen in Grad. */
export const WINKEL_SCHRITT = 0.5;

/** Winkel auf halbe Grad runden und in 0 bis unter 360 bringen. */
export function normWinkel(winkel: number): number {
  const w = Math.round(winkel / WINKEL_SCHRITT) * WINKEL_SCHRITT;
  return ((w % 360) + 360) % 360;
}

/** „37°“ oder „37,5°“. */
export function winkelText(winkel: number): string {
  return `${String(normWinkel(winkel)).replace('.', ',')}°`;
}

/** Liegt der Punkt im Zielkreis (mit etwas Spielraum zum Anfassen)? */
export function imZielkreis(t: PanzerAnsicht, x: number, y: number): boolean {
  const m = rohrDrehpunkt(t);
  return Math.hypot(x - m.x, y - m.y) <= ZIEL_RADIUS + 12;
}

/**
 * Zusatzknöpfe für Finger: Fahren und Feinverstellung im Match, Vollbild und das Zeichen
 * „Gerät drehen“ im Hochformat. Nur Symbole, halb durchsichtig.
 */
import { UI } from './stil';
import { kasten, knopfBei, type Knopf } from './menu';

import type { Stage } from './stage';
import { RAND_FARBE } from './stage';

const B = 108;
const H = 100;
const UNTEN = 680;
const OBEN = 572;
const RECHTS = 1600 - 24 - B;

/** Die Knöpfe im Match; über der Leiste, links Fahren, rechts Winkel (oben) und Kraft (unten). */
export const TOUCH_KNOEPFE: readonly Knopf[] = [
  knopfBei('fahren:-', 24, UNTEN, B, H, ''),
  knopfBei('fahren:+', 24 + B + 14, UNTEN, B, H, ''),
  knopfBei('winkel:+', RECHTS - B - 14, OBEN, B, H, ''),
  knopfBei('winkel:-', RECHTS, OBEN, B, H, ''),
  knopfBei('kraft:-', RECHTS - B - 14, UNTEN, B, H, ''),
  knopfBei('kraft:+', RECHTS, UNTEN, B, H, ''),
];

/** Oben rechts, auf Start, Einstellungen und in der Pause. */
export const VOLLBILD_KNOPF: Knopf = knopfBei('vollbild', 1490, 90, 86, 72, '');

/** Pfeil-Dreieck um (x, y) mit Spitze nach links (-1) oder rechts (+1). */
function dreieck(c: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  c.beginPath();
  c.moveTo(x + 18 * r, y);
  c.lineTo(x - 12 * r, y - 20);
  c.lineTo(x - 12 * r, y + 20);
  c.closePath();
  c.fill();
}

/** Drehpfeil: richtung +1 = gegen den Uhrzeigersinn (Winkel größer). */
function drehpfeil(c: CanvasRenderingContext2D, x: number, y: number, richtung: number): void {
  c.save();
  c.translate(x, y + 4);
  c.scale(-richtung, 1);
  c.lineWidth = 5;
  c.beginPath();
  c.arc(0, 0, 22, Math.PI * 0.85, Math.PI * 1.95);
  c.stroke();
  // Spitze am Ende des Bogens
  const a = Math.PI * 1.95;
  c.translate(Math.cos(a) * 22, Math.sin(a) * 22);
  c.rotate(a + Math.PI / 2);
  c.beginPath();
  c.moveTo(14, 0);
  c.lineTo(-2, -10);
  c.lineTo(-2, 10);
  c.closePath();
  c.fill();
  c.restore();
}

/** Symbol für Kraft: ein Keil (Kegel wie in der Zielanzeige) mit Minus oder Plus. */
function kraftZeichen(c: CanvasRenderingContext2D, x: number, y: number, plus: boolean): void {
  c.fillRect(x - 18, y - 3, 36, 6);
  if (plus) c.fillRect(x - 3, y - 18, 6, 36);
}

export function zeichneTouchKnopf(c: CanvasRenderingContext2D, k: Knopf, an: boolean): void {
  const f = k.feld;
  const x = f.x + f.b / 2;
  const y = f.y + f.h / 2;
  const [art, r] = k.id.split(':');
  const dir = r === '+' ? 1 : -1;
  c.save();
  c.fillStyle = an ? 'rgba(126, 184, 236, 0.3)' : 'rgba(5, 14, 27, 0.45)';
  kasten(c, f);
  c.fill();
  c.strokeStyle = UI.akzent;
  c.globalAlpha *= an ? 1 : 0.55;
  c.lineWidth = 2;
  c.stroke();
  c.fillStyle = an ? '#ffffff' : UI.akzent;
  c.strokeStyle = c.fillStyle;
  if (art === 'fahren') dreieck(c, x, y, dir);
  else if (art === 'winkel') drehpfeil(c, x, y, dir);
  else kraftZeichen(c, x, y, dir > 0);
  c.restore();
}

/** Vier Ecken: ins Vollbild (nach außen) oder heraus (nach innen). */
export function zeichneVollbildKnopf(c: CanvasRenderingContext2D, k: Knopf, voll: boolean): void {
  const f = k.feld;
  const x = f.x + f.b / 2;
  const y = f.y + f.h / 2;
  c.save();
  c.fillStyle = 'rgba(5, 14, 27, 0.7)';
  kasten(c, f);
  c.fill();
  c.strokeStyle = UI.akzent;
  c.lineWidth = 1.5;
  c.stroke();
  c.lineWidth = 4;
  for (const [sx, sy] of [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ] as const) {
    const ex = x + sx * (voll ? 9 : 20);
    const ey = y + sy * (voll ? 9 : 18);
    const l = voll ? 10 : -10;
    c.beginPath();
    c.moveTo(ex + sx * l, ey);
    c.lineTo(ex, ey);
    c.lineTo(ex, ey + sy * l);
    c.stroke();
  }
  c.restore();
}

/** Hochformat: statt des winzigen Spiels nur ein Gerät mit Drehpfeil, über das ganze Fenster. */
export function zeichneDrehen(stage: Stage): void {
  stage.anpassen();
  const { ctx: c, canvas, dpr } = stage;
  c.save();
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.fillStyle = RAND_FARBE;
  c.fillRect(0, 0, canvas.width, canvas.height);
  c.translate(canvas.width / 2, canvas.height / 2);
  c.scale(dpr, dpr);
  c.strokeStyle = UI.akzent;
  c.fillStyle = UI.akzent;
  c.lineWidth = 4;
  c.lineJoin = 'round';
  // Gerät aufrecht (blass) und quer (hell)
  c.globalAlpha = 0.35;
  c.strokeRect(-26, -46, 52, 92);
  c.globalAlpha = 1;
  c.strokeRect(-46, -26, 92, 52);
  c.beginPath();
  c.arc(0, 0, 70, -Math.PI * 0.45, -Math.PI * 0.05);
  c.stroke();
  const a = -Math.PI * 0.05;
  c.translate(Math.cos(a) * 70, Math.sin(a) * 70);
  c.rotate(a + Math.PI / 2);
  c.beginPath();
  c.moveTo(14, 0);
  c.lineTo(-2, -10);
  c.lineTo(-2, 10);
  c.closePath();
  c.fill();
  c.restore();
}

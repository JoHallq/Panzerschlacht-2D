/**
 * Versorgungskisten im Neon-Stil: gelbe Kiste mit Kreuzband. Die Schwebe-Kiste trägt oben einen
 * kleinen Mast mit Propeller in Cyan, der sich dreht, und wippt leicht auf und ab (nur Anzeige,
 * die Trefferfläche bleibt fest).
 */
import { fpToInt } from '../sim/fixed';
import { KISTE_H, KISTE_HALB, type Kiste } from '../sim/kisten';
import { NEON, leuchten } from './neon';

/** Propeller: Mast über der Kiste und halbe Blattlänge, in Pixeln. */
const MAST = 7;
const BLATT = 13;
/** So weit wippt die Schwebe-Kiste (Pixel). */
const WIPPEN = 2;

function zeichnePropeller(c: CanvasRenderingContext2D, oben: number, tick: number): void {
  c.strokeStyle = 'rgba(210, 250, 255, 0.8)';
  c.lineWidth = 1.5;
  c.beginPath();
  c.moveTo(0, oben);
  c.lineTo(0, oben - MAST);
  c.stroke();
  // Drehung von der Seite gesehen: Blätter werden kürzer und länger
  const nabe = oben - MAST;
  const lang = BLATT * Math.abs(Math.cos(tick * 0.45));
  c.fillStyle = 'rgba(42, 245, 255, 0.18)';
  c.beginPath();
  c.ellipse(0, nabe, BLATT, 2.5, 0, 0, Math.PI * 2);
  c.fill();
  leuchten(
    c,
    NEON.cyan,
    6,
    () => {
      c.strokeStyle = NEON.cyan;
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(-lang, nabe);
      c.lineTo(lang, nabe);
      c.stroke();
    },
    1,
  );
  c.fillStyle = NEON.cyan;
  c.fillRect(-1.5, nabe - 1.5, 3, 3);
}

function zeichneKiste(c: CanvasRenderingContext2D, k: Kiste, tick: number): void {
  const x = fpToInt(k.x);
  const schwebt = k.art === 'schwebe';
  const y = fpToInt(k.y) + (schwebt ? Math.sin((tick + k.id * 37) / 20) * WIPPEN : 0);
  c.save();
  c.translate(x, y);
  const l = -KISTE_HALB;
  const o = -KISTE_H;
  if (schwebt) zeichnePropeller(c, o, tick + k.id * 7);
  c.fillStyle = 'rgba(255, 194, 26, 0.3)';
  c.fillRect(l, o, 2 * KISTE_HALB, KISTE_H);
  leuchten(c, NEON.gelb, 10, () => {
    c.strokeStyle = NEON.gelb;
    c.lineWidth = 2;
    c.strokeRect(l + 1, o + 1, 2 * KISTE_HALB - 2, KISTE_H - 2);
  });
  c.strokeStyle = NEON.gelb;
  c.lineWidth = 1.5;
  c.beginPath();
  c.moveTo(l + 1, o + KISTE_H / 2);
  c.lineTo(-l - 1, o + KISTE_H / 2);
  c.moveTo(0, o + 1);
  c.lineTo(0, -1);
  c.stroke();
  c.restore();
}

export function zeichneKisten(
  c: CanvasRenderingContext2D,
  kisten: readonly Kiste[],
  tick: number,
): void {
  for (const k of kisten) zeichneKiste(c, k, tick);
}

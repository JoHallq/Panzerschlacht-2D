/**
 * Leuchtsignal (Luftpost, Ananasregen, Kakteenhagel, Untergrundbewegung): Lichtsäule an der
 * Markierung, die Markierung selbst, die Bomben von oben und die aufsteigenden Wühlmäuse.
 */
import type { Effekt } from '../../sim/bausteine';
import { SUB_ONE, type Projectile } from '../../sim/projectile';
import { NEON, leuchten } from '../neon';

/** Lichtsäule: von der Markierung nach oben (Angriff von oben) oder nach unten (von unten). */
export function zeichneLeuchtsignal(c: CanvasRenderingContext2D, e: Effekt, tick: number): void {
  const st = e.st;
  const oben = st['leuchtsignal.angriff'] !== 2;
  const farbe = oben ? NEON.gelb : NEON.pink;
  const breite = 3 + Math.sin(tick * 0.4) * 1.5;
  const bis = oben ? 0 : 900;
  c.save();
  const verlauf = c.createLinearGradient(0, e.y, 0, bis);
  verlauf.addColorStop(0, farbe);
  verlauf.addColorStop(1, 'rgba(0,0,0,0)');
  c.globalAlpha = 0.5;
  c.fillStyle = verlauf;
  c.fillRect(e.x - breite, Math.min(e.y, bis), breite * 2, Math.abs(bis - e.y));
  c.globalAlpha = 1;
  c.strokeStyle = farbe;
  c.lineWidth = 1.5;
  leuchten(
    c,
    farbe,
    8,
    () => {
      c.beginPath();
      c.arc(e.x, e.y, 5 + Math.sin(tick * 0.5) * 1.5, 0, Math.PI * 2);
      c.stroke();
    },
    1,
  );
  c.restore();
}

/** Geschoss eines Leuchtsignal-Angriffs: Markierung (Raute), Bombe oder aufsteigende Wühlmaus. */
export function zeichneLeuchtGeschoss(
  c: CanvasRenderingContext2D,
  p: Projectile,
  tick: number,
): void {
  const x = p.x / SUB_ONE;
  const y = p.y / SUB_ONE;
  const art = p.st['leuchtsignal.bombe'] ?? 0;
  c.save();
  c.lineWidth = 1.6;
  c.lineJoin = 'round';
  if (art === 0) {
    // Markierung: blinkende Raute
    c.strokeStyle = NEON.gelb;
    leuchten(
      c,
      NEON.gelb,
      7,
      () => {
        const r = 4 + (tick % 12 < 6 ? 1.5 : 0);
        c.beginPath();
        c.moveTo(x, y - r);
        c.lineTo(x + r, y);
        c.lineTo(x, y + r);
        c.lineTo(x - r, y);
        c.closePath();
        c.stroke();
      },
      1,
    );
  } else if (art === 1) {
    // Bombe: Körper mit Leitwerk, fällt senkrecht
    c.strokeStyle = NEON.pink;
    leuchten(
      c,
      NEON.pink,
      6,
      () => {
        c.beginPath();
        c.ellipse(x, y, 2.6, 4.2, 0, 0, Math.PI * 2);
        c.moveTo(x - 3.5, y - 7);
        c.lineTo(x, y - 4);
        c.lineTo(x + 3.5, y - 7);
        c.stroke();
      },
      1,
    );
  } else {
    // Wühlmaus von unten: Bohrerspitze nach oben
    c.strokeStyle = NEON.gruen;
    leuchten(
      c,
      NEON.gruen,
      6,
      () => {
        c.beginPath();
        c.moveTo(x, y - 6);
        c.lineTo(x + 3, y + 3);
        c.lineTo(x - 3, y + 3);
        c.closePath();
        c.stroke();
      },
      1,
    );
  }
  c.restore();
}

/** Wühlmaus (Wühlmaus-Reihe, Bodenstoß): Bohrer mit Spirale entlang der Flugrichtung. */
import { SUB_ONE, type Projectile } from '../../sim/projectile';
import { weapon } from '../../sim/weapons';
import { NEON, leuchten } from '../neon';
import { zeichneAnhalten } from './anhalten';
import { zeichneLeuchtGeschoss } from './leuchtsignal';

export function zeichneWuehlmaus(c: CanvasRenderingContext2D, p: Projectile, tick: number): void {
  // die Markierung der Untergrundbewegung wühlt nicht: sie sieht aus wie jede Markierung
  if (p.st['wuehlen.aktiv'] !== 1) {
    zeichneLeuchtGeschoss(c, p, tick);
    return;
  }
  // aufsteigende Wühlmäuse vom Leuchtsignal zeichnet der Leuchtsignal-Zeichner
  if (p.st['leuchtsignal.bombe']) {
    zeichneLeuchtGeschoss(c, p, tick);
    return;
  }
  // der Bodenstoß ist ein Amboss, der durch den Boden fliegt
  if (weapon(p.weapon).bausteine?.some((b) => b.art === 'anhalten')) {
    zeichneAnhalten(c, p, tick);
    return;
  }
  const x = p.x / SUB_ONE;
  const y = p.y / SUB_ONE;
  const len = Math.hypot(p.vx, p.vy) || 1;
  const dx = p.vx / len;
  const dy = p.vy / len;
  const unter = p.st['wuehlen.unter'] === 1;
  c.save();
  c.strokeStyle = unter ? NEON.pink : NEON.gruen;
  c.lineWidth = 1.6;
  c.lineJoin = 'round';
  leuchten(
    c,
    unter ? NEON.pink : NEON.gruen,
    6,
    () => {
      // Spitze vorn, Rillen quer dazu, die sich mit der Zeit verschieben
      c.beginPath();
      c.moveTo(x + dx * 7, y + dy * 7);
      c.lineTo(x - dx * 4 - dy * 3.5, y - dy * 4 + dx * 3.5);
      c.lineTo(x - dx * 4 + dy * 3.5, y - dy * 4 - dx * 3.5);
      c.closePath();
      c.stroke();
      const s = (tick % 6) / 6;
      for (let i = 0; i < 2; i++) {
        const k = 2 - ((i + s) * 5) / 2;
        c.beginPath();
        c.moveTo(x + dx * k - dy * 2.5, y + dy * k + dx * 2.5);
        c.lineTo(x + dx * k + dy * 2.5, y + dy * k - dx * 2.5);
        c.stroke();
      }
    },
    1,
  );
  c.restore();
}

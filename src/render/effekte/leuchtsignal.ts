/** Leuchtsignal (Luftpost, Ananasregen, Kakteenhagel, Untergrundbewegung): Säule an der Markierung. */
import type { Effekt } from '../../sim/bausteine';
import { weapon } from '../../sim/weapons';
import { geschossBild } from '../../sim/weapons/geschosse';
import { leuchten } from '../neon';
import { beschrifte, feldFarbe } from '../objekte';

/** Lichtsäule: von der Markierung nach oben (Angriff von oben) oder nach unten (von unten). */
export function zeichneLeuchtsignal(c: CanvasRenderingContext2D, e: Effekt, tick: number): void {
  const st = e.st;
  const oben = st['leuchtsignal.angriff'] !== 2;
  const farbe = geschossBild(weapon(e.weapon)).farbe;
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
  // die Markierung flog durch ein Feld: Faktor für den ganzen Angriff anzeigen
  if (e.boost > 1) beschrifte(c, `${e.boost}x`, e.x + 20, e.y - 16, feldFarbe(e.boost), 16);
}

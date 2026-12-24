/** Zeichner für den Funkenregen (Baustein funken): ein paar flimmernde Lichtpunkte über dem Einschlag. */
import { NEON, leuchten } from '../neon';
import type { EffektZeichner } from './typ';

export const zeichneFunken: EffektZeichner = (c, e, tick) => {
  const f = e.st['funken.flaeche'] ?? 40;
  c.save();
  c.fillStyle = NEON.gelb;
  leuchten(c, NEON.gelb, 8, () => {
    for (let i = 0; i < 6; i++) {
      // Position wandert langsam, je Punkt versetzt; nur Anzeige, keine Simulation
      const a = (tick * 0.07 + i * 1.7) % (Math.PI * 2);
      const r = f * (0.35 + 0.1 * i);
      const x = e.x + Math.cos(a + i) * r * 0.9;
      const y = e.y + Math.sin(a * 1.3 + i) * r * 0.5 - 4;
      c.globalAlpha = 0.5 + 0.5 * Math.sin(tick * 0.3 + i * 2);
      c.beginPath();
      c.arc(x, y, 2, 0, Math.PI * 2);
      c.fill();
    }
  });
  c.restore();
};

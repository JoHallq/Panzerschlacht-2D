/**
 * Wühlen (Wühlmaus, Torpedoschwarm, Riesenwühler, Bodenstoß): Das Geschoss fliegt durch die
 * Luft, taucht beim ersten Bodenkontakt in den Boden ein und fliegt dort weiter. Unter der
 * Erde ist die Schwerkraft umgekehrt: Es bremst, dreht und steigt mit der Beschleunigung
 * `auftrieb` (1/4096 Pixel pro Tick², Vorgabe 1200) wieder auf. Sobald es aus dem Boden
 * herauskommt, explodiert es dort. Im Boden ist es windfest.
 * Nur Geschosse mit wuehlen.aktiv = 1 wühlen (Vorgabe: ja; `aktiv: 0` für die Waffe, deren
 * Markierung normal fliegt und erst die vom Leuchtsignal erzeugten Wühlmäuse wühlen).
 * Zustand: wuehlen.aktiv, wuehlen.unter (1 = steckt im Boden).
 * Haken flug und boden ändern nur das Geschoss.
 */
import { SUB_ONE, schwerkraft } from '../projectile';
import type { Baustein } from './typ';
import { wert } from './p3hilfe';

export const wuehlen: Baustein = {
  art: 'wuehlen',
  bodenPunkt: true,
  abschuss(p, ref) {
    p.st['wuehlen.aktiv'] = wert(ref, 'aktiv', 1);
    p.st['wuehlen.unter'] = 0;
  },
  boden(p) {
    if (p.st['wuehlen.aktiv'] !== 1) return undefined;
    p.st['wuehlen.unter'] = 1;
    p.windproof = true;
    return 'durch';
  },
  flug(p, ref, umg) {
    if (p.st['wuehlen.aktiv'] !== 1 || p.st['wuehlen.unter'] !== 1) return undefined;
    const x = Math.floor(p.x / SUB_ONE);
    const y = Math.floor(p.y / SUB_ONE);
    // aus dem Boden heraus: hier explodiert es
    if (!umg.terrain.isSolid(x, y)) return { kind: 'hit', x, y, tank: false };
    // umgekehrte Schwerkraft: stepProjectile addiert danach die Schwerkraft, übrig bleibt `auftrieb` nach oben
    if (p.gravity) p.vy -= wert(ref, 'auftrieb', 1200) + schwerkraft(umg.terrain);
    // am unzerstörbaren Boden der Welt kehrt es um
    if (y >= umg.terrain.height - 4 && p.vy > 0) p.vy = -p.vy;
    return undefined;
  },
};

/**
 * Durchschuss (Maulwurfsauge): Das Geschoss fliegt durch den Boden, als wäre dort Luft, und
 * explodiert nur an einem Panzer. Es lässt das Gelände unberührt (Waffe: terrain 'none') und
 * kann deshalb auch aus einem Hang heraus oder durch einen Berg hindurch feuern. Fällt es unten
 * aus der Welt, ist der Schuss verloren (kein Aufschlag).
 * Haken flug und boden ändern nur das Geschoss.
 */
import { SUB_ONE } from '../projectile';
import type { Baustein } from './typ';

export const durchschuss: Baustein = {
  art: 'durchschuss',
  bodenPunkt: true,
  boden: () => 'durch',
  flug(p, _ref, umg) {
    if (Math.floor(p.y / SUB_ONE) >= umg.terrain.height - 1) return { kind: 'gone' };
    return undefined;
  },
};

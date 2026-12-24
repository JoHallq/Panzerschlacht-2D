/**
 * Gestankwolke (Fischtonne, Schmiedholdt). Beim Aufschlag entsteht zusätzlich zur normalen
 * Explosion eine Wolke um den Einschlag (Radius `radius` Pixel). Sie steht `takte` mal `takt`
 * Ticks, macht bei jedem Takt `schaden` an jedem Panzer darin (Abstand zur Trefferfläche
 * kleiner als der Radius) und verschwindet dann: eine Flächenwirkung im selben Zug.
 * Zustand: gestankwolke.schaden, .takte, .takt, .radius.
 */
import { distanceToTank } from '../projectile';
import type { Baustein } from './typ';
import { wert } from './p4hilfe';

export const gestankwolke: Baustein = {
  art: 'gestankwolke',
  aufschlag(p, ref, welt, x, y) {
    welt.addEffekt({
      art: 'gestankwolke',
      owner: p.owner,
      weapon: p.weapon,
      x,
      y,
      boost: p.boost,
      st: {
        'gestankwolke.schaden': wert(ref, 'schaden', 5),
        'gestankwolke.takte': wert(ref, 'takte', 3),
        'gestankwolke.takt': wert(ref, 'takt', 15),
        'gestankwolke.radius': wert(ref, 'radius', 44),
      },
    });
    // die normale Explosion bleibt
  },
  effekt(e, welt) {
    const st = e.st;
    const takt = st['gestankwolke.takt']!;
    if (e.age % takt === takt - 1) {
      for (const t of welt.tanks) {
        if (t.hp > 0 && distanceToTank(t, e.x, e.y) < st['gestankwolke.radius']!) {
          welt.hurt(t, st['gestankwolke.schaden']! * e.boost, {
            shooter: e.owner,
            weapon: e.weapon,
          });
        }
      }
    }
    return e.age + 1 < st['gestankwolke.takte']! * takt;
  },
};

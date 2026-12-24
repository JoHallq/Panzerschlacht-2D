/**
 * Graben (Maulwurf, Großmaulwurf, Baggersee): Beim Aufschlag entsteht ein Effekt, der `n` mal
 * an derselben Stelle explodiert, eine Explosion alle `takt` Ticks (die erste sofort), und so
 * ein Loch gräbt. Jede Explosion sitzt `tiefer` Pixel unter der vorigen. Mit `streu` springt
 * der Maulwurf nach jeder Explosion um bis zu ±streu Pixel zur Seite und landet dort auf dem
 * Boden (Baggersee). Radius und Schaden sind die der Waffe; die normale Explosion entfällt.
 * Zustand: graben.n (Rest), .takt, .tiefer, .streu, .schaden, .radius, .keinKrater.
 */
import { clamp } from '../fixed';
import type { Baustein } from './typ';
import { bodenY, ohneKrater, sprengen, wert } from './p3hilfe';

export const graben: Baustein = {
  art: 'graben',
  aufschlag(p, ref, welt, x, y, tank) {
    // Ein Panzertreffer steckt in der Luft: dann beginnt das Loch am Boden darunter
    const y0 = tank ? bodenY(welt.terrain, x, y) : y;
    welt.addEffekt({
      art: 'graben',
      owner: p.owner,
      weapon: p.weapon,
      x,
      y: y0,
      boost: p.boost,
      st: {
        'graben.n': wert(ref, 'n', 5),
        'graben.takt': wert(ref, 'takt', 14),
        'graben.tiefer': wert(ref, 'tiefer', 5),
        'graben.streu': wert(ref, 'streu', 0),
        'graben.schaden': p.damage,
        'graben.radius': p.radius,
        'graben.keinKrater': ohneKrater(p, tank),
      },
    });
    return false;
  },
  effekt(e, welt) {
    const st = e.st;
    if (e.age % st['graben.takt']! !== 0) return true;
    sprengen(
      welt,
      e,
      st['graben.keinKrater'] === 1,
      e.x,
      e.y,
      st['graben.radius']!,
      st['graben.schaden']!,
    );
    st['graben.n']!--;
    if (st['graben.n']! <= 0) return false;
    const t = welt.terrain;
    const streu = st['graben.streu']!;
    if (streu > 0) {
      // der Maulwurf springt zur Seite und landet dort auf dem Boden
      e.x = clamp(e.x + welt.rng.int(-streu, streu), 0, t.width - 1);
      e.y = bodenY(t, e.x, e.y);
    } else {
      e.y += st['graben.tiefer']!;
    }
    return true;
  },
};

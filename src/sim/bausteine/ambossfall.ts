/**
 * Amboss von oben (Schmiedholdt). Beim Aufschlag entsteht ein Effekt, der nach `verzoegerung`
 * Ticks (so lange steht noch die Gestankwolke) einen Amboss über dem Einschlag oben im Bild
 * loslässt. Er fällt mit 22 Pixeln pro Tick senkrecht, ohne Wind, und explodiert am ersten
 * Boden oder Panzer (Radius `radius`, Schaden `schaden`, Geländewirkung der Waffe).
 * Die normale Explosion bleibt. Zustand: ambossfall.y (Höhe des Ambosses),
 * ambossfall.schaden, .radius, .verzoegerung.
 */
import { inHitbox } from '../projectile';
import { weapon } from '../weapons';
import type { Baustein } from './typ';
import { wert } from './p4hilfe';

const FALLTEMPO = 22;
/** Halbe Breite des Ambosses für den Panzertreffer, in Pixeln. */
const HALB = 6;

export const ambossfall: Baustein = {
  art: 'ambossfall',
  aufschlag(p, ref, welt, x, y) {
    welt.addEffekt({
      art: 'ambossfall',
      owner: p.owner,
      weapon: p.weapon,
      x,
      y,
      boost: p.boost,
      st: {
        'ambossfall.y': -30,
        'ambossfall.schaden': wert(ref, 'schaden', 40),
        'ambossfall.radius': wert(ref, 'radius', 22),
        'ambossfall.verzoegerung': wert(ref, 'verzoegerung', 60),
      },
    });
    // die normale Explosion bleibt
  },
  effekt(e, welt) {
    const st = e.st;
    if (e.age < st['ambossfall.verzoegerung']!) return true;
    let y = st['ambossfall.y']!;
    for (let i = 0; i < FALLTEMPO; i++) {
      y++;
      const traf =
        y >= 0 &&
        (welt.terrain.isSolid(e.x, y) ||
          welt.tanks.some(
            (t) => t.hp > 0 && [-HALB, 0, HALB].some((dx) => inHitbox(t, e.x + dx, y)),
          ));
      if (traf) {
        welt.explodeAt(
          {
            radius: st['ambossfall.radius']!,
            damage: st['ambossfall.schaden']! * e.boost,
            terrain: weapon(e.weapon).terrain,
          },
          e.x,
          y,
          { shooter: e.owner, weapon: e.weapon },
        );
        return false;
      }
    }
    st['ambossfall.y'] = y;
    return y < welt.terrain.height;
  },
};

/**
 * Pendeln am Boden (Reißverschluss, Doppelzipp, Zipperlein-Quartett). Beim Aufschlag entstehen
 * `kugeln` Energiekugeln (je ein Effekt), die ab dem Einschlag am Boden hin und her pendeln:
 * höchstens `reichweite` Pixel nach jeder Seite, `tempo` Pixel pro Tick, `dauer` Ticks lang.
 * Die erste Kugel startet nach rechts, die zweite nach links und so weiter. Jedes Mal, wenn eine
 * Kugel (Radius = Waffenradius) einen Panzer neu berührt, macht sie `schaden` (Standard
 * Waffenschaden) an ihm; solange sie ihn berührt, nur einmal. Steile Wände klettert sie hoch und
 * hinunter (STUFE Pixel pro Tick).
 * Mehrere Gruppen mit anderen Werten (Quartett): den Baustein mehrfach eintragen.
 * Die normale Explosion entfällt, das Gelände bleibt heil.
 * Zustand: pendeln.x0, .dir, .reichweite, .tempo, .dauer, .schaden, .radius und pendeln.k<id>
 * (1, solange die Kugel den Panzer mit dieser id berührt).
 */
import { clamp } from '../fixed';
import { distanceToTank } from '../projectile';
import type { Baustein } from './typ';
import { wert } from './p4hilfe';

/** So hoch schwebt die Kugel über dem Boden, in Pixeln. */
const HOEHE = 4;
/** So viele Pixel geht es pro Tick höchstens hinauf oder hinunter. */
const STUFE = 14;

export const pendeln: Baustein = {
  art: 'pendeln',
  aufschlag(p, ref, welt, x, y) {
    const t = welt.terrain;
    const gy = t.surfaceY(clamp(x, 0, t.width - 1));
    for (let i = 0; i < wert(ref, 'kugeln', 1); i++) {
      welt.addEffekt({
        art: 'pendeln',
        owner: p.owner,
        weapon: p.weapon,
        x,
        y: gy < t.height ? gy - HOEHE : y,
        boost: p.boost,
        st: {
          'pendeln.x0': x,
          'pendeln.dir': i % 2 === 0 ? 1 : -1,
          'pendeln.reichweite': wert(ref, 'reichweite', 40),
          'pendeln.tempo': wert(ref, 'tempo', 4),
          'pendeln.dauer': wert(ref, 'dauer', 160),
          'pendeln.schaden': wert(ref, 'schaden', p.damage),
          'pendeln.radius': p.radius,
        },
      });
    }
    return false;
  },
  effekt(e, welt) {
    const st = e.st;
    const t = welt.terrain;
    let nx = e.x + st['pendeln.dir']! * st['pendeln.tempo']!;
    const x0 = st['pendeln.x0']!;
    const r = st['pendeln.reichweite']!;
    if (nx > x0 + r || nx >= t.width) {
      st['pendeln.dir'] = -1;
      nx = Math.min(x0 + r, t.width - 1);
    } else if (nx < x0 - r || nx < 0) {
      st['pendeln.dir'] = 1;
      nx = Math.max(x0 - r, 0);
    }
    const hier = t.surfaceY(e.x) - HOEHE;
    const dort = t.surfaceY(nx) - HOEHE;
    if (e.y - dort > STUFE) {
      // steile Wand: erst hinauf, dann weiter
      e.y -= STUFE;
    } else if (Math.min(hier, dort) - e.y > STUFE) {
      // über eine Kante gelaufen: erst hinunter, dann weiter
      e.y += STUFE;
    } else {
      e.x = nx;
      e.y = Math.min(dort, e.y + STUFE);
    }
    for (const tank of welt.tanks) {
      if (tank.hp <= 0) continue;
      const key = `pendeln.k${tank.id}`;
      const innen = distanceToTank(tank, e.x, e.y) < st['pendeln.radius']!;
      if (innen && !st[key]) {
        welt.hurt(tank, st['pendeln.schaden']! * e.boost, { shooter: e.owner, weapon: e.weapon });
      }
      if (innen) st[key] = 1;
      else if (st[key]) st[key] = 0;
    }
    return e.age + 1 < st['pendeln.dauer']!;
  },
};

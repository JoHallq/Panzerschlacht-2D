/**
 * Flammen, die mehrmals brennen (Funke, Lagerfeuer, Fegefeuer). Beim Aufschlag entstehen
 * `anzahl` Flammen mit Streuung (`streuung` Pixel nach jeder Seite) auf dem Boden. Sie brennen
 * `brennen`-mal im Abstand von `takt` Ticks, noch im selben Zug (Flächenwirkung, keine
 * Dauer-Effekte). Jede Flamme macht pro Brennen den Waffenschaden (p.damage) an jedem Panzer,
 * den sie berührt (Radius = p.radius). Die normale Explosion entfällt, das Gelände bleibt heil.
 * Zustand: flammen.x<i>/y<i> (Flammenorte), flammen.n, .brennen, .takt, .schaden, .radius.
 */
import { distanceToTank } from '../projectile';
import { clamp } from '../fixed';
import type { Baustein } from './typ';
import { bodenY, wert } from './p4hilfe';

export const flammen: Baustein = {
  art: 'flammen',
  aufschlag(p, ref, welt, x, y) {
    const n = wert(ref, 'anzahl', 12);
    const streu = wert(ref, 'streuung', 70);
    const st: Record<string, number> = {
      'flammen.n': n,
      'flammen.brennen': wert(ref, 'brennen', 2),
      'flammen.takt': wert(ref, 'takt', 20),
      'flammen.schaden': p.damage,
      'flammen.radius': p.radius,
    };
    for (let i = 0; i < n; i++) {
      // Mittel aus zwei Würfen: mehr Flammen nahe der Mitte, wenige weit draußen
      const dx = Math.trunc((welt.rng.int(-streu, streu) + welt.rng.int(-streu, streu)) / 2);
      const fx = clamp(x + dx, 0, welt.terrain.width - 1);
      st[`flammen.x${i}`] = fx;
      st[`flammen.y${i}`] = bodenY(welt.terrain, fx, y);
    }
    welt.addEffekt({ art: 'flammen', owner: p.owner, weapon: p.weapon, x, y, boost: p.boost, st });
    return false;
  },
  effekt(e, welt) {
    const st = e.st;
    const takt = st['flammen.takt']!;
    if (e.age % takt === 0) {
      for (let i = 0; i < st['flammen.n']!; i++) {
        const fx = st[`flammen.x${i}`]!;
        const fy = st[`flammen.y${i}`]!;
        for (const t of welt.tanks) {
          if (t.hp > 0 && distanceToTank(t, fx, fy) < st['flammen.radius']!) {
            welt.hurt(t, st['flammen.schaden']! * e.boost, { shooter: e.owner, weapon: e.weapon });
          }
        }
      }
    }
    return e.age + 1 < st['flammen.brennen']! * takt;
  },
};

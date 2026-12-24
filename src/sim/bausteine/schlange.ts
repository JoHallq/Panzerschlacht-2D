/**
 * Schlange (Blindschleiche, Würgeschlange, Königskobra). Beim Aufschlag entsteht ein Effekt,
 * der `n` mal explodiert (Waffenradius und -schaden), alle `takt` Ticks, und dazwischen `schritt`
 * Pixel weiterkriecht. Der Zufall (welt.rng) lenkt sie: Mit `senkrecht` Prozent Wahrscheinlichkeit
 * geht ein Schritt senkrecht nach unten in den Boden, sonst waagerecht, wobei sie mit 30 %
 * die Richtung wechselt. Nach einem waagerechten Schritt rutscht der Kopf auf den Boden
 * (höchstens 40 Pixel). Die normale Explosion entfällt.
 * Zustand: schlange.n (Rest), .takt, .schritt, .senkrecht, .dir, .schaden, .radius und die
 * letzten Kopfpositionen schlange.hx<i>/hy<i> (nur für das Zeichnen des Körpers).
 * Der Kopf ist e.x/e.y.
 */
import { clamp } from '../fixed';
import { ROCK_H } from '../terrain';
import { weapon } from '../weapons';
import type { Baustein } from './typ';
import { wert } from './p4hilfe';

export const SCHLANGE_KOERPER = 6;

export const schlange: Baustein = {
  art: 'schlange',
  aufschlag(p, ref, welt, x, y) {
    const st: Record<string, number> = {
      'schlange.n': wert(ref, 'n', 10),
      'schlange.takt': wert(ref, 'takt', 8),
      'schlange.schritt': wert(ref, 'schritt', 10),
      'schlange.senkrecht': wert(ref, 'senkrecht', 10),
      'schlange.dir': welt.rng.int(0, 1) * 2 - 1,
      'schlange.schaden': p.damage,
      'schlange.radius': p.radius,
    };
    for (let i = 0; i < SCHLANGE_KOERPER; i++) {
      st[`schlange.hx${i}`] = x;
      st[`schlange.hy${i}`] = y;
    }
    welt.addEffekt({ art: 'schlange', owner: p.owner, weapon: p.weapon, x, y, boost: p.boost, st });
    return false;
  },
  effekt(e, welt) {
    const st = e.st;
    if (e.age % st['schlange.takt']! !== 0) return true;
    welt.explodeAt(
      {
        radius: st['schlange.radius']!,
        damage: st['schlange.schaden']! * e.boost,
        terrain: weapon(e.weapon).terrain,
      },
      e.x,
      e.y,
      { shooter: e.owner, weapon: e.weapon },
    );
    st['schlange.n']!--;
    if (st['schlange.n']! <= 0) return false;

    // Körper nachziehen: alte Kopfpositionen eins weiterreichen
    for (let i = SCHLANGE_KOERPER - 1; i > 0; i--) {
      st[`schlange.hx${i}`] = st[`schlange.hx${i - 1}`]!;
      st[`schlange.hy${i}`] = st[`schlange.hy${i - 1}`]!;
    }
    st['schlange.hx0'] = e.x;
    st['schlange.hy0'] = e.y;

    const t = welt.terrain;
    const schritt = st['schlange.schritt']!;
    const boden = t.height - ROCK_H - 2;
    if (welt.rng.int(0, 99) < st['schlange.senkrecht']!) {
      e.y = Math.min(e.y + schritt, boden);
    } else {
      if (welt.rng.int(0, 99) < 30) st['schlange.dir'] = -st['schlange.dir']!;
      const nx = e.x + st['schlange.dir']! * schritt;
      if (nx < 0 || nx >= t.width) st['schlange.dir'] = -st['schlange.dir']!;
      e.x = clamp(e.x + st['schlange.dir']! * schritt, 0, t.width - 1);
      // der Kopf folgt dem Boden: fällt er ins Leere, rutscht er hinunter
      for (let i = 0; i < 40 && e.y < boden && !t.isSolid(e.x, e.y + 3); i++) e.y++;
    }
    return true;
  },
};

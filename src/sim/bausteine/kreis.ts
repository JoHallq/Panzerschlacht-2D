/**
 * Explosionen im Kreis (Gänseblümchen, Blumenstrauß). Beim Aufschlag entsteht ein Effekt, der
 * nach `start` Ticks (Standard 0) `n` Explosionen im Kreis um den Einschlag setzt, eine alle
 * `takt` Ticks, im Abstand `abstand` Pixel vom Mittelpunkt. Radius und Schaden sind die der
 * Waffe, mit `radius` und `schaden` überschreibbar. Mehrere Kreise (Blumenstrauß): den
 * Baustein mehrfach eintragen. Die normale Explosion entfällt.
 * Zustand: kreis.n, .abstand, .takt, .start, .schaden, .radius.
 */
import { mulCos, mulSin } from '../fixed';
import { weapon } from '../weapons';
import type { Baustein } from './typ';
import { wert } from './p4hilfe';

export const kreis: Baustein = {
  art: 'kreis',
  aufschlag(p, ref, welt, x, y) {
    welt.addEffekt({
      art: 'kreis',
      owner: p.owner,
      weapon: p.weapon,
      x,
      y,
      boost: p.boost,
      st: {
        'kreis.n': wert(ref, 'n', 8),
        'kreis.abstand': wert(ref, 'abstand', 24),
        'kreis.takt': wert(ref, 'takt', 3),
        'kreis.start': wert(ref, 'start', 0),
        'kreis.schaden': wert(ref, 'schaden', p.damage),
        'kreis.radius': wert(ref, 'radius', p.radius),
      },
    });
    return false;
  },
  effekt(e, welt) {
    const st = e.st;
    const n = st['kreis.n']!;
    const takt = st['kreis.takt']!;
    const t = e.age - st['kreis.start']!;
    if (t < 0) return true;
    if (t % takt !== 0) return true;
    const i = t / takt;
    const winkel = Math.trunc((i * 3600) / n);
    welt.explodeAt(
      {
        radius: st['kreis.radius']!,
        damage: st['kreis.schaden']! * e.boost,
        terrain: weapon(e.weapon).terrain,
      },
      e.x + mulCos(st['kreis.abstand']!, winkel),
      e.y - mulSin(st['kreis.abstand']!, winkel),
      { shooter: e.owner, weapon: e.weapon },
    );
    return i + 1 < n;
  },
};

/**
 * Funken am Einschlag (Glühwürmchen): Statt einer Explosion entsteht am Einschlag ein Effekt,
 * der `anzahl` kleine Funken nacheinander (alle `takt` Ticks einer) an zufälligen Stellen in der
 * Fläche um den Einschlag (Halbbreite `flaeche` Pixel) zünden lässt. Jeder Funke ist eine
 * Explosion mit Radius und Schaden der Waffe, ohne Geländewirkung. Wie viele einen Panzer
 * treffen, entscheidet der Zufall (welt.rng).
 *
 * Werte: anzahl, flaeche (Pixel), takt (Ticks zwischen zwei Funken).
 * Zustand des Effekts: funken.rest, funken.flaeche, funken.takt, funken.schaden, funken.radius.
 */
import { zahl } from './hilfe';
import type { Baustein } from './typ';

export const funken: Baustein = {
  art: 'funken',
  aufschlag(p, ref, welt, x, y, tank) {
    welt.addEffekt({
      art: 'funken',
      owner: p.owner,
      weapon: p.weapon,
      // etwas über dem Boden, damit die Funken eine Wolke bilden; am Panzer genau dort
      x,
      y: tank ? y : y - 6,
      boost: p.boost,
      st: {
        'funken.rest': zahl(ref, 'anzahl', 10),
        'funken.flaeche': zahl(ref, 'flaeche', 40),
        'funken.takt': zahl(ref, 'takt', 2),
        'funken.schaden': p.damage,
        'funken.radius': p.radius,
      },
    });
    return false;
  },
  effekt(e, welt) {
    const takt = e.st['funken.takt']!;
    if (e.age % takt !== 0) return true;
    const f = e.st['funken.flaeche']!;
    const dx = welt.rng.int(-f, f);
    const dy = welt.rng.int(-f, Math.trunc(f / 3));
    welt.explodeAt(
      {
        radius: e.st['funken.radius']!,
        damage: e.st['funken.schaden']! * e.boost,
        terrain: 'none',
      },
      e.x + dx,
      e.y + dy,
      { shooter: e.owner, weapon: e.weapon },
    );
    e.st['funken.rest']!--;
    return e.st['funken.rest']! > 0;
  },
};

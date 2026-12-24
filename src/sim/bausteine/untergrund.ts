/**
 * Explosionen im Boden (Erdloch, Bodenfalle, Kraterfeld): Beim Aufschlag entsteht ein Effekt,
 * der `n` Explosionen unter der Oberfläche setzt, eine alle `takt` Ticks (die erste sofort).
 * Die normale Explosion entfällt. Ausgangspunkt ist die Oberfläche am Einschlag (bei einem
 * Panzertreffer der Boden darunter).
 * - modus 'reihe' (Vorgabe): waagerecht nebeneinander, `abstand` Pixel auseinander, gleichmäßig
 *   um den Einschlag, jeweils `tiefe` Pixel unter der Oberfläche. `durchgaenge`-mal nacheinander
 *   (Vorgabe 1): Jeder gräbt die nachgerutschte Erde weg; der Schaden verteilt sich darauf.
 * - modus 'zufall': zufällig (welt.rng) bis ±`streu` Pixel seitlich und 0 bis `tiefe` Pixel
 *   unter der Oberfläche.
 * Radius und Schaden sind die der Waffe.
 * Zustand: untergrund.n (Rest), .i (Nummer), .zufall (0/1), .abstand, .streu, .tiefe, .takt,
 * .gesamt (je Durchgang), .durchgaenge, .schaden, .radius, .keinKrater.
 */
import type { Baustein } from './typ';
import { bodenY, ohneKrater, sprengen, wert } from './p3hilfe';

export const untergrund: Baustein = {
  art: 'untergrund',
  aufschlag(p, ref, welt, x, y, tank) {
    const n = wert(ref, 'n', 4);
    const durchgaenge = wert(ref, 'durchgaenge', 1);
    welt.addEffekt({
      art: 'untergrund',
      owner: p.owner,
      weapon: p.weapon,
      x,
      y: bodenY(welt.terrain, x, y),
      boost: p.boost,
      st: {
        'untergrund.n': n * durchgaenge,
        'untergrund.gesamt': n,
        'untergrund.durchgaenge': durchgaenge,
        'untergrund.zufall': ref.modus === 'zufall' ? 1 : 0,
        'untergrund.abstand': wert(ref, 'abstand', 24),
        'untergrund.streu': wert(ref, 'streu', 60),
        'untergrund.tiefe': wert(ref, 'tiefe', 10),
        'untergrund.takt': wert(ref, 'takt', 4),
        'untergrund.schaden': Math.trunc(p.damage / durchgaenge),
        'untergrund.radius': p.radius,
        'untergrund.keinKrater': ohneKrater(p, tank),
      },
    });
    return false;
  },
  effekt(e, welt) {
    const st = e.st;
    if (e.age % st['untergrund.takt']! !== 0) return true;
    const gesamt = st['untergrund.gesamt']!;
    const nr = gesamt * (st['untergrund.durchgaenge'] ?? 1) - st['untergrund.n']!;
    const i = nr % gesamt;
    const tiefe = st['untergrund.tiefe']!;
    let x: number;
    let y: number;
    if (st['untergrund.zufall'] === 1) {
      const streu = st['untergrund.streu']!;
      x = e.x + welt.rng.int(-streu, streu);
      y = e.y + 1 + welt.rng.int(0, tiefe);
    } else {
      x = e.x + Math.trunc(((2 * i - (gesamt - 1)) * st['untergrund.abstand']!) / 2);
      y = e.y + tiefe;
    }
    sprengen(
      welt,
      e,
      st['untergrund.keinKrater'] === 1,
      x,
      y,
      st['untergrund.radius']!,
      st['untergrund.schaden']!,
    );
    st['untergrund.n']!--;
    return st['untergrund.n']! > 0;
  },
};

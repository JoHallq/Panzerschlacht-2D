/**
 * Rollen am Boden (Kullerkeks, Rückwärtsrolle): Beim ersten Bodenkontakt explodiert das Geschoss
 * nicht, sondern rollt am Gelände entlang, in Flugrichtung (rueckwaerts: 1 = gegen die
 * Flugrichtung). Es explodiert, wenn es einen Panzer berührt oder `weg` Pixel gerollt ist (oder am
 * Kartenrand). Steile Wände klettert es hoch. Ein Schneeball wächst dabei von schadenStart/radiusStart auf
 * die Werte der Waffe. Trifft er aus der Luft direkt einen Panzer, zählt der volle Schaden.
 *
 * Werte: tempo (1/256 Pixel pro Tick), weg (Pixel), rueckwaerts (0/1), schadenStart, radiusStart.
 * Zustand: rollen.an, rollen.dir, rollen.acc, rollen.weg (siehe bodenlauf.ts),
 * rollen.schaden und rollen.radius (Endwerte beim Wachsen).
 */
import type { BausteinRef } from '../weapons';
import { laeuft, laufTick, laufWeg, startLauf } from './bodenlauf';
import { zahl } from './hilfe';
import type { Baustein } from './typ';

const PRE = 'rollen';

export const rollen: Baustein = {
  art: 'rollen',
  abschuss(p, ref: BausteinRef, _i, w) {
    if (ref.schadenStart === undefined) return;
    p.st['rollen.schaden'] = w.damage;
    p.st['rollen.radius'] = w.radius;
  },
  flug(p, ref, umg) {
    if (!laeuft(p, PRE)) return undefined;
    const wegMax = zahl(ref, 'weg', 200);
    if (p.st['rollen.schaden'] !== undefined) {
      // wachsen mit dem bisherigen Weg
      const k = Math.min(laufWeg(p, PRE), wegMax);
      const s0 = zahl(ref, 'schadenStart', 1);
      const r0 = zahl(ref, 'radiusStart', 1);
      p.damage = s0 + Math.floor(((p.st['rollen.schaden']! - s0) * k) / wegMax);
      p.damageFar = p.damage;
      p.radius = r0 + Math.floor(((p.st['rollen.radius']! - r0) * k) / wegMax);
    }
    return laufTick(p, umg, PRE, zahl(ref, 'tempo', 512), wegMax);
  },
  boden(p, ref) {
    if (laeuft(p, PRE)) return undefined;
    // ab dem ersten Bodenkontakt klein anfangen (flug lässt ihn wachsen)
    if (p.st['rollen.schaden'] !== undefined && laufWeg(p, PRE) === 0) {
      p.damage = zahl(ref, 'schadenStart', p.damage);
      p.damageFar = p.damage;
      p.radius = zahl(ref, 'radiusStart', p.radius);
    }
    // Weg schon verbraucht (nach freiem Fall): hier explodieren
    if (laufWeg(p, PRE) >= zahl(ref, 'weg', 200)) return 'aufschlag';
    startLauf(p, PRE, (p.vx >= 0 ? 1 : -1) * (zahl(ref, 'rueckwaerts', 0) ? -1 : 1));
    return 'halt';
  },
};

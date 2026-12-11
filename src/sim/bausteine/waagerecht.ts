/**
 * Waagerechte Wirkung vom Einschlag aus. Zwei Arten (ref.modus):
 * - 'kette' (Horizont): `n` Explosionen je Seite im Abstand `abstand` Pixel, eine alle `takt`
 *   Ticks, von innen nach außen; Schaden und Radius der Waffe, Geländewirkung der Waffe.
 *   Die normale Explosion entfällt. Zustand: waagerecht.n, .abstand, .takt, .schaden, .radius.
 * - 'strahl' (Kehrbesen): zwei Geschosse fliegen vom Einschlag nach links und rechts mit
 *   `tempo` Pixeln pro Tick, ohne Schwerkraft und Wind, durch das Gelände, ohne Reichweite;
 *   sie explodieren am ersten Panzer, den sie treffen, oder verschwinden am Kartenrand.
 *   Zustand der Teile: waagerecht.teil (Markierung), waagerecht.dir (-1 oder 1).
 */
import { SUB_ONE } from '../projectile';
import { weapon } from '../weapons';
import type { Baustein } from './typ';
import { wert } from './p4hilfe';

/** So viele Pixel über dem Einschlag im Boden starten die Strahlen, damit sie Panzer treffen. */
const START_HOEHE = 6;

export const waagerecht: Baustein = {
  art: 'waagerecht',
  flug(p) {
    // Die Randwand spiegelt das Geschoss: wer umkehrt, hat die Karte verlassen
    if (p.st['waagerecht.teil'] && Math.sign(p.vx) !== p.st['waagerecht.dir']) {
      return { kind: 'gone' };
    }
    return undefined;
  },
  boden(p) {
    return p.st['waagerecht.teil'] ? 'durch' : undefined;
  },
  aufschlag(p, ref, welt, x, y, tank) {
    if (p.st['waagerecht.teil']) return undefined;
    if (ref.modus === 'strahl') {
      const tempo = wert(ref, 'tempo', 10);
      for (const dir of [-1, 1]) {
        // am Boden etwas höher ansetzen, sonst flöge der Strahl unter den Panzern durch
        const sy = tank ? y : y - START_HOEHE;
        welt.spawn({
          ...p,
          x: x * SUB_ONE,
          y: sy * SUB_ONE,
          vx: dir * tempo * SUB_ONE,
          vy: 0,
          wait: 0,
          age: 0,
          leftOwner: true,
          gravity: false,
          windproof: true,
          bouncesLeft: 0,
          terrain: 'none',
          st: { 'waagerecht.teil': 1, 'waagerecht.dir': dir },
          trail: [x, sy],
        });
      }
      return false;
    }
    welt.addEffekt({
      art: 'waagerecht',
      owner: p.owner,
      weapon: p.weapon,
      x,
      y,
      boost: p.boost,
      st: {
        'waagerecht.n': wert(ref, 'n', 5),
        'waagerecht.abstand': wert(ref, 'abstand', 14),
        'waagerecht.takt': wert(ref, 'takt', 3),
        'waagerecht.schaden': p.damage,
        'waagerecht.radius': p.radius,
      },
    });
    return false;
  },
  effekt(e, welt) {
    const st = e.st;
    const takt = st['waagerecht.takt']!;
    if (e.age % takt !== 0) return true;
    const k = e.age / takt + 1;
    for (const seite of [-1, 1]) {
      const x = e.x + seite * k * st['waagerecht.abstand']!;
      if (x < 0 || x >= welt.terrain.width) continue;
      welt.explodeAt(
        {
          radius: st['waagerecht.radius']!,
          damage: st['waagerecht.schaden']! * e.boost,
          terrain: weapon(e.weapon).terrain,
        },
        x,
        e.y,
        { shooter: e.owner, weapon: e.weapon },
      );
    }
    return k < st['waagerecht.n']!;
  },
};

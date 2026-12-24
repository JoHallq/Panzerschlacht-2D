/**
 * Waagerechte Wirkung vom Einschlag aus. Zwei Arten (ref.modus):
 * - 'kette' (Horizont): `n` Explosionen je Seite im Abstand `abstand` Pixel, eine alle `takt`
 *   Ticks, von innen nach außen; Schaden und Radius der Waffe, Geländewirkung der Waffe.
 *   Die normale Explosion entfällt. Zustand: waagerecht.n, .abstand, .takt, .schaden, .radius.
 * - 'strahl' (Kehrbesen): zwei Geschosse fliegen vom Einschlag nach links und rechts mit
 *   `tempo` Pixeln pro Tick, ohne Schwerkraft und Wind, durch das Gelände, ohne Reichweite, und
 *   treffen jeden Panzer auf ihrer Höhe einmal, bis zum Kartenrand. Nur ein Item Schild hält sie
 *   auf. Bei einem direkten Panzertreffer starten sie neben ihm und verfehlen ihn.
 *   Zustand der Teile: waagerecht.teil (Markierung), waagerecht.dir (-1 oder 1),
 *   waagerecht.traf (Bitmaske der Panzer-ids, die er schon getroffen hat),
 *   waagerecht.x0 (Start, für die Länge des Balkens).
 */
import { SUB_ONE, distanceToTank } from '../projectile';
import { weapon } from '../weapons';
import type { World } from '../world';
import type { Baustein } from './typ';
import { wert } from './p4hilfe';

/** So viele Pixel über dem Einschlag im Boden starten die Strahlen, damit sie Panzer treffen. */
const START_HOEHE = 6;

/** Bitmaske der lebenden Panzer, die weniger als r von (x, y) entfernt sind. */
function maske(welt: World, x: number, y: number, r: number): number {
  let m = 0;
  for (const t of welt.tanks) if (t.hp > 0 && distanceToTank(t, x, y) < r) m |= 1 << t.id;
  return m;
}

export const waagerecht: Baustein = {
  art: 'waagerecht',
  panzer(p, _ref, t) {
    return ((p.st['waagerecht.traf'] ?? 0) >> t.id) & 1 ? 'durch' : undefined;
  },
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
    if (p.st['waagerecht.teil']) {
      if (!tank) return undefined;
      // jeden Panzer hier genau einmal treffen, auch wenn sie dicht stehen, dann weiterfliegen
      const vorher = p.st['waagerecht.traf']!;
      const hier = maske(welt, x, y, p.radius);
      const ursache = { shooter: p.owner, weapon: p.weapon };
      welt.explodeAt({ radius: p.radius, damage: 0, terrain: 'none' }, x, y, ursache);
      for (const t of welt.tanks)
        if (hier & ~vorher & (1 << t.id)) welt.hurt(t, p.damage * p.boost, ursache);
      const st = { ...p.st, 'waagerecht.traf': vorher | hier };
      welt.spawn({ ...p, st, trail: [x, y] });
      return false;
    }
    if (ref.modus === 'strahl') {
      const tempo = wert(ref, 'tempo', 10);
      const traf = tank ? maske(welt, x, y, p.radius) : 0;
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
          st: {
            'waagerecht.teil': 1,
            'waagerecht.dir': dir,
            'waagerecht.traf': traf,
            'waagerecht.x0': x,
          },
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

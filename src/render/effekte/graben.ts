/** Graben (Maulwurf, Baggersee): ein Feuerball, der nach jedem Einschlag senkrecht hochspringt. */
import type { Effekt } from '../../sim/bausteine';
import { weapon } from '../../sim/weapons';
import { GROESSEN, geschossBild } from '../../sim/weapons/geschosse';
import { zeichneForm } from '../geschoss';

const SPRUNG = 46;

export function zeichneGraben(c: CanvasRenderingContext2D, e: Effekt): void {
  const phase = (e.age % e.st['graben.takt']!) / e.st['graben.takt']!;
  const b = geschossBild(weapon(e.weapon));
  const y = e.y - Math.sin(phase * Math.PI) * SPRUNG;
  // die Leuchtspur kehrt oben die Richtung um
  zeichneForm(
    c,
    'feuerball',
    b.farbe,
    e.x,
    y,
    GROESSEN[b.groesse] * 1.3,
    (phase < 0.5 ? -1 : 1) * (Math.PI / 2),
  );
}

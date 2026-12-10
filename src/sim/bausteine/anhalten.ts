/**
 * Anhalten über dem Gegner (Amboss, Bodenstoß): Das Geschoss fliegt seine Bahn und bleibt
 * stehen, sobald es waagerecht über (von 'oben', Vorgabe) oder unter (von 'unten', im Boden)
 * einem Gegner ist, also einem lebenden Panzer eines anderen Teams. Es hält `halt` Ticks
 * (Vorgabe 30) und stürzt dann senkrecht und windfest mit `fall` (1/4096 Pixel pro Tick)
 * auf ihn zu: von oben nach unten, von unten nach oben (ohne Schwerkraft). Kommt kein Gegner
 * in Reichweite, fliegt es wie jedes andere Geschoss.
 * 'unten' setzt den Baustein wuehlen davor voraus (er lässt das Geschoss durch den Boden
 * fliegen und lässt es beim Auftauchen explodieren).
 * Zustand: anhalten.stufe (0 = sucht, 1 = hält, 2 = fällt), anhalten.rest (Haltezeit).
 * Haken flug ändert nur das Geschoss.
 */
import { HITBOX_H, SUB_ONE } from '../projectile';
import { tankCol, tankFoot } from '../tank';
import type { Baustein } from './typ';
import { wert } from './p3hilfe';

export const anhalten: Baustein = {
  art: 'anhalten',
  flug(p, ref, umg) {
    const stufe = p.st['anhalten.stufe'] ?? 0;
    const unten = ref.von === 'unten';
    if (stufe === 2) return undefined;
    if (stufe === 1) {
      p.vx = 0;
      p.vy = 0;
      p.st['anhalten.rest']!--;
      if (p.st['anhalten.rest']! > 0) return { kind: 'fly' };
      p.st['anhalten.stufe'] = 2;
      p.windproof = true;
      const fall = wert(ref, 'fall', 32768);
      if (unten) {
        p.gravity = false;
        p.vy = -fall;
      } else {
        p.vy = fall;
      }
      return undefined;
    }
    const px = Math.floor(p.x / SUB_ONE);
    const py = Math.floor(p.y / SUB_ONE);
    if (umg.terrain.isSolid(px, py) !== unten) return undefined;
    const eigen = umg.tanks.find((t) => t.id === p.owner);
    if (!eigen) return undefined;
    // Fenster: ein halber Schritt, damit auch schnelle Geschosse nicht daran vorbeifliegen
    const halb = Math.ceil(Math.abs(p.vx) / SUB_ONE / 2) + 1;
    for (const t of umg.tanks) {
      if (t.hp <= 0 || t.id === p.owner || t.team === eigen.team) continue;
      const col = tankCol(t);
      const foot = tankFoot(t);
      const richtig = unten ? py > foot : py < foot - HITBOX_H;
      if (!richtig || Math.abs(px - col) > halb) continue;
      p.x = col * SUB_ONE;
      p.vx = 0;
      p.vy = 0;
      p.st['anhalten.stufe'] = 1;
      p.st['anhalten.rest'] = wert(ref, 'halt', 30);
      return { kind: 'fly' };
    }
    return undefined;
  },
};

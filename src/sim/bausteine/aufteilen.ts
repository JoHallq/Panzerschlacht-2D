/**
 * Aufteilen (Ananas-Trio, Bruchpilot, Stachelbeere, Bananenschale …): Das Geschoss zerfällt in
 * Teile, am Ende (beim Aufschlag am Boden oder Panzer) oder kurz vor dem Boden. Auch mehrfach:
 * Jedes Teil kann sich bei seinem Aufschlag erneut aufteilen (stufen).
 *
 * Werte:
 * - wann: 'aufschlag' (Vorgabe) oder 'boden' (kurz vor dem Boden, fallend, `hoehe` Pixel darüber)
 * - teile: Zahl der normalen Teile; schalen: Zahl der Schalen (rutschen), kommen nach den Teilen
 * - stufen: wie oft aufgeteilt wird (Vorgabe 1); nur die letzten Teile explodieren
 * - wellen: 1 = auch die Teile, die sich noch einmal aufteilen, explodieren (Kettenreaktion)
 * - behalten: 1 = das Geschoss explodiert beim Aufschlag zusätzlich selbst (Ananas-Trio)
 * - verteilung: 'seitlich' (Vorgabe: fliegen hoch und zur Seite weg, vy = -hoch, vx von -tempo
 *   bis +tempo) oder 'fortsetzen' (fliegen weiter wie das Geschoss, nur seitlich um ±tempo versetzt)
 * - tempo, hoch: Geschwindigkeiten in 1/4096 Pixel pro Tick
 * - schaden, radius: Werte der Teile (Vorgabe: die des Geschosses)
 * - schalenSchaden, schalenRadius: Werte der Schalen (Vorgabe: wie die Teile)
 * - abprall: wie oft ein Teil harmlos abprallt (Vorgabe 0)
 *
 * Trifft das Geschoss direkt einen Panzer, explodiert es dort mit Radius und Schaden der Waffe
 * und teilt sich trotzdem: Die Teile starten über dem Dach und fliegen hoch und zur Seite weg.
 *
 * Die Teile sind eine Größenklasse kleiner als das Geschoss (kontakt.ts).
 * Zustand: aufteilen.rest (Aufteilungen, die noch kommen), rutschen.schale (Teil ist Schale).
 * Die Teile erben Besitzer, Waffe und boost; sie landen an der Schussspur des Besitzers.
 */
import { SUB_ONE, type Projectile } from '../projectile';
import { TEIL, ueberPanzer } from '../kontakt';
import type { BausteinRef } from '../weapons';
import { zahl } from './hilfe';
import type { Baustein } from './typ';

const REST = 'aufteilen.rest';

/** Seitlicher Versatz des Teils i von n: von -tempo bis +tempo, gleichmäßig. */
function versatz(i: number, n: number, tempo: number): number {
  return n > 1 ? Math.trunc(((2 * i - (n - 1)) * tempo) / (n - 1)) : 0;
}

export const aufteilen: Baustein = {
  art: 'aufteilen',
  abschuss(p, ref) {
    p.st[REST] = zahl(ref, 'stufen', 1);
  },
  flug(p, ref, umg) {
    if (ref.wann !== 'boden' || (p.st[REST] ?? 0) <= 0 || p.vy <= 0) return undefined;
    const x = Math.floor(p.x / SUB_ONE);
    const y = Math.floor(p.y / SUB_ONE);
    const hoehe = zahl(ref, 'hoehe', 40);
    for (let k = 1; k <= hoehe; k++) {
      if (umg.terrain.isSolid(x, y + k)) return { kind: 'hit', x, y, tank: false };
    }
    return undefined;
  },
  aufschlag(p, ref: BausteinRef, welt, x, y, tank) {
    const rest = p.st[REST] ?? 0;
    if (rest <= 0) return undefined;
    // Direkter Panzertreffer: Das Geschoss explodiert wie sonst und wirft seine Teile vom Dach
    // aus weg. Nur bei der Ananas (behalten) zünden sie gleich mit am Panzer.
    const vomDach = tank && !ref.behalten;
    // Aufschlag im Boden: Teile starten knapp darüber, damit sie nicht im Gelände stecken
    let y0 = !tank && welt.terrain.isSolid(x, y) ? y - 3 : y;
    if (vomDach) y0 = ueberPanzer(welt.tanks, x, y).y;
    const teile = zahl(ref, 'teile', 2);
    const schalen = zahl(ref, 'schalen', 0);
    const n = teile + schalen;
    const tempo = zahl(ref, 'tempo', 8192);
    const fortsetzen = ref.verteilung === 'fortsetzen' && !vomDach;
    for (let i = 0; i < n; i++) {
      const schale = i >= teile;
      const schaden = schale
        ? zahl(ref, 'schalenSchaden', zahl(ref, 'schaden', p.damage))
        : zahl(ref, 'schaden', p.damage);
      const radius = schale
        ? zahl(ref, 'schalenRadius', zahl(ref, 'radius', p.radius))
        : zahl(ref, 'radius', p.radius);
      const dx = versatz(i, n, tempo);
      const teil: Projectile = {
        ...p,
        x: x * SUB_ONE,
        y: y0 * SUB_ONE,
        vx: fortsetzen ? p.vx + dx : dx,
        vy: fortsetzen ? p.vy : -zahl(ref, 'hoch', 8192),
        wait: 0,
        age: 0,
        bouncesLeft: zahl(ref, 'abprall', 0),
        radius,
        damage: schaden,
        damageFar: schaden,
        st: {
          ...p.st,
          [REST]: rest - 1,
          [TEIL]: (p.st[TEIL] ?? 0) + 1,
          'rutschen.schale': schale ? 1 : 0,
        },
        trail: [x, y0],
      };
      welt.spawn(teil);
    }
    return ref.behalten || tank || (ref.wellen && p.st[TEIL]) ? undefined : false;
  },
};

/**
 * Platzierung der Map-Objekte (2.9, 2.10, 2.13) aus dem Spiel-Zufall der Welt (world.rng).
 *
 * - objekteStart: beim Matchbeginn Bumper, feste Portale und die Felder der ersten Runde.
 * - objekteNeueRunde: bei jeder neuen Runde Felder altern lassen und neu würfeln, bei zufälligen
 *   Portalen neu setzen.
 *
 * Gültig ist ein Platz, wenn die Hülle (Kreis um das Objekt) im Spielfeld liegt, ringsum Luft
 * ist (Abstand zum Gelände), kein Panzer waagerecht näher als TANK_SPERRE steht (auch nicht
 * darüber) und andere Objekte Abstand halten. Findet sich nach VERSUCHE kein Platz, entfällt das Objekt.
 */
import { isqrt, mulCos, mulSin } from './fixed';
import type { Feld, Objekte, Portal } from './objekte';
import { STRICH_HALB } from './objekte';
import { tankCol } from './tank';
import { WORLD_W } from './terrain';
import type { World } from './world';

/** Bumper pro Match (Anzahl zufällig in diesem Bereich). */
export const BUMPER_ANZAHL = { min: 3, max: 6 } as const;
/** Anteil der Kreise unter den Bumpern in Prozent; der Rest sind Striche. */
export const KREIS_PROZENT = 40;
export const STRICH_LAENGE = { min: 40, max: 100 } as const;
export const KREIS_RADIUS = { min: 14, max: 30 } as const;
/** Chance auf ein neues Feld pro Runde in Prozent, Anteil x3 unter den Feldern, Lebensdauer in Runden. */
export const FELD_CHANCE = 40;
export const X3_PROZENT = 30;
export const FELD_DAUER = { min: 1, max: 3 } as const;
export const FELD_RADIUS = 34;
export const PORTAL_RADIUS = 20;
/** Mindestabstand der beiden Portale eines Paars (waagerecht). */
export const PORTAL_ABSTAND = 300;
/** Waagerechter Mindestabstand zwischen Panzer und Objekt (Hülle). */
export const TANK_SPERRE = 60;
/** Mindestabstand zwischen Hüllen und zum Gelände. */
export const OBJEKT_ABSTAND = 24;
export const GELAENDE_ABSTAND = 24;
const RAND = 30;
/** Höhe der Mitte über dem höchsten Gelände darunter (Mitte minus Hülle). */
const HOEHE = { min: 50, max: 220 } as const;
const VERSUCHE = 40;

interface Huelle {
  x: number;
  y: number;
  r: number;
}

function huellen(o: Objekte): Huelle[] {
  return [
    ...o.bumper.map((b) =>
      b.art === 'kreis'
        ? { x: b.x, y: b.y, r: b.r }
        : {
            x: (b.x + b.x2) >> 1,
            y: (b.y + b.y2) >> 1,
            r: (isqrt((b.x2 - b.x) ** 2 + (b.y2 - b.y) ** 2) >> 1) + STRICH_HALB + 1,
          },
    ),
    ...o.felder.map((f) => ({ x: f.x, y: f.y, r: f.r })),
    ...o.portale.map((p) => ({ x: p.x, y: p.y, r: p.r })),
  ];
}

function gueltig(w: World, h: Huelle): boolean {
  const t = w.terrain;
  if (h.x - h.r < RAND || h.x + h.r > t.width - RAND || h.y - h.r < RAND) return false;
  const m = h.r + GELAENDE_ABSTAND;
  for (let yy = h.y - m; yy <= h.y + m; yy += 6) {
    for (let xx = h.x - m; xx <= h.x + m; xx += 6) if (t.isSolid(xx, yy)) return false;
  }
  for (const k of w.tanks) {
    if (k.hp <= 0) continue;
    const c = tankCol(k);
    if (c > h.x - h.r - TANK_SPERRE && c < h.x + h.r + TANK_SPERRE) return false;
  }
  for (const a of huellen(w.objekte)) {
    const d = h.r + a.r + OBJEKT_ABSTAND;
    if ((h.x - a.x) ** 2 + (h.y - a.y) ** 2 < d * d) return false;
  }
  return true;
}

/** Höhe der Mitte für Spalte x: eine zufällige Strecke über dem höchsten Gelände in Reichweite r. */
function hoeheBei(w: World, x: number, r: number): number {
  let boden = w.terrain.height;
  for (let xx = x - r; xx <= x + r; xx += 4) boden = Math.min(boden, w.terrain.surfaceY(xx));
  return boden - w.rng.int(HOEHE.min, HOEHE.max) - r;
}

function setzeBumper(w: World): void {
  const o = w.objekte;
  const n = w.rng.int(BUMPER_ANZAHL.min, BUMPER_ANZAHL.max);
  for (let i = 0; i < n; i++) {
    const kreis = w.rng.chance(KREIS_PROZENT);
    for (let v = 0; v < VERSUCHE; v++) {
      const x = w.rng.int(RAND, WORLD_W - RAND);
      if (kreis) {
        const r = w.rng.int(KREIS_RADIUS.min, KREIS_RADIUS.max);
        const h = { x, y: hoeheBei(w, x, r), r };
        if (!gueltig(w, h)) continue;
        o.bumper.push({ art: 'kreis', x, y: h.y, x2: 0, y2: 0, r });
      } else {
        const laenge = w.rng.int(STRICH_LAENGE.min, STRICH_LAENGE.max);
        const winkel = w.rng.int(0, 179) * 10;
        const hx = mulCos(laenge >> 1, winkel);
        const hy = mulSin(laenge >> 1, winkel);
        const r = (laenge >> 1) + STRICH_HALB + 1;
        const y = hoeheBei(w, x, r);
        if (!gueltig(w, { x, y, r })) continue;
        o.bumper.push({ art: 'strich', x: x - hx, y: y - hy, x2: x + hx, y2: y + hy, r: 0 });
      }
      break;
    }
  }
}

/** Setzt n Portalpaare; ein Paar, das sich nicht platzieren lässt, entfällt. */
function setzePortale(w: World, n: number): void {
  const o = w.objekte;
  for (let paar = 0; paar < n; paar++) {
    const neu: Portal[] = [];
    for (let ende = 0; ende < 2; ende++) {
      for (let v = 0; v < VERSUCHE; v++) {
        const x = w.rng.int(RAND, WORLD_W - RAND);
        if (neu[0] && Math.abs(x - neu[0].x) < PORTAL_ABSTAND) continue;
        const h = { x, y: hoeheBei(w, x, PORTAL_RADIUS), r: PORTAL_RADIUS };
        if (!gueltig(w, h)) continue;
        // das erste Portal zählt schon für den Abstand des zweiten
        neu.push({ paar, ende: ende as 0 | 1, ...h });
        o.portale.push(neu[neu.length - 1]!);
        break;
      }
    }
    if (neu.length < 2) o.portale = o.portale.filter((p) => p.paar !== paar);
  }
}

/** Neues Feld mit Chance FELD_CHANCE: in der Luft zwischen zwei Gegnern. */
function wuerfleFeld(w: World): void {
  const o = w.objekte;
  if (!w.rng.chance(FELD_CHANCE)) return;
  const lebende = w.tanks.filter((t) => t.hp > 0);
  const paare: [number, number][] = [];
  for (const a of lebende) {
    for (const b of lebende) {
      if (a.id < b.id && w.feinde(a, b) && Math.abs(tankCol(a) - tankCol(b)) >= 200) {
        paare.push([tankCol(a), tankCol(b)]);
      }
    }
  }
  if (paare.length === 0) return;
  const [a, b] = paare[w.rng.below(paare.length)]!;
  const faktor = w.rng.chance(X3_PROZENT) ? 3 : 2;
  const bleibt = w.rng.int(FELD_DAUER.min, FELD_DAUER.max);
  const lo = Math.min(a, b);
  const breite = Math.abs(a - b);
  for (let v = 0; v < VERSUCHE; v++) {
    // mittlere Hälfte der Strecke zwischen den beiden
    const x = lo + w.rng.int(breite >> 2, breite - (breite >> 2));
    const h = { x, y: hoeheBei(w, x, FELD_RADIUS), r: FELD_RADIUS };
    if (!gueltig(w, h)) continue;
    const f: Feld = { id: o.naechsteId++, faktor, bleibt, ...h };
    o.felder.push(f);
    return;
  }
}

/** Matchbeginn: Bumper, feste Portale und die Felder der ersten Runde. */
export function objekteStart(w: World): void {
  const o = w.objekte;
  if (o.optionen.bumper) setzeBumper(w);
  if (o.optionen.portale === 'fest') setzePortale(w, 1);
  else if (o.optionen.portale === 'zufall') setzePortale(w, w.rng.int(1, 2));
  if (o.optionen.felder) wuerfleFeld(w);
}

/** Neue Runde: Felder altern und verschwinden, ein neues Feld kommt mit 40 % Chance, zufällige Portale ziehen um. */
export function objekteNeueRunde(w: World): void {
  const o = w.objekte;
  if (o.optionen.felder) {
    for (const f of o.felder) f.bleibt--;
    o.felder = o.felder.filter((f) => f.bleibt > 0);
  }
  if (o.optionen.portale === 'zufall') {
    o.portale = [];
    setzePortale(w, w.rng.int(1, 2));
  }
  if (o.optionen.felder) wuerfleFeld(w);
}

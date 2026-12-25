/**
 * Lockstep: Prüfung fremder Eingaben (3.3). Eine Eingabe, die ein richtiger Client nie schicken
 * würde, ist ein Zeichen für einen Fehler oder einen Schummler: Der Host schließt den Absender aus.
 */
import { ITEM_ARTEN } from '../sim/items';
import { WEAPONS } from '../sim/weapons';
import type { Input } from '../sim/world';
import type { Pruefsumme } from './lockstepSumme';

/** Ganze Zahl im Bereich von bis bis (beide eingeschlossen)? */
function imBereich(x: unknown, von: number, bis: number): boolean {
  return typeof x === 'number' && Number.isInteger(x) && x >= von && x <= bis;
}

function ganzOderFehlt(x: unknown): boolean {
  return x === undefined || (typeof x === 'number' && Number.isInteger(x));
}

function wahrOderFehlt(x: unknown): boolean {
  return x === undefined || typeof x === 'boolean';
}

/** Ist das eine mögliche Eingabe für den Panzer tankId? (Waffe im Besitz wird erst beim Anwenden geprüft.) */
export function eingabeMoeglich(i: unknown, tankId: number): i is Input {
  if (typeof i !== 'object' || i === null) return false;
  const e = i as Record<string, unknown>;
  return (
    e.tankId === tankId &&
    imBereich(e.move, -1, 1) &&
    imBereich(e.angle, 0, 3599) &&
    imBereich(e.power, 0, 100) &&
    (e.weaponId === undefined || imBereich(e.weaponId, 0, WEAPONS.length - 1)) &&
    (e.item === undefined || imBereich(e.item, 0, ITEM_ARTEN.length - 1)) &&
    ganzOderFehlt(e.itemX) &&
    ganzOderFehlt(e.itemY) &&
    wahrOderFehlt(e.confirm) &&
    wahrOderFehlt(e.aufgeben)
  );
}

/** Hat die Prüfsumme die richtige Form? */
export function summeMoeglich(p: Partial<Record<keyof Pruefsumme, unknown>>): boolean {
  const max = Number.MAX_SAFE_INTEGER;
  return (
    imBereich(p.runde, 0, 100_000) &&
    imBereich(p.tick, 0, max) &&
    imBereich(p.hash, -max, max) &&
    wahrOderFehlt(p.ende)
  );
}

/** Zwei Eingaben gleich? (Doppelt geschickte Eingaben nach einem Wiederverbinden.) */
export function gleicheEingabe(a: Input | null, b: Input | null): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

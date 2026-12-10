/**
 * Waffen sind Daten plus Verhaltensbausteine, kein Sondercode pro Waffe.
 * Die Grundbausteine setzt projectile.ts um: Anzahl und Streuung, Salve, Schwerkraft, Wind,
 * Abpraller, Geländewirkung, Schaden nach Flugweite. Alles Weitere (Aufteilen, Rollen, Graben,
 * Flammen …) sind Bausteine in sim/bausteine/, die eine Waffe über `bausteine` einschaltet.
 * Schaden, Familie und Geländewirkung stammen aus dem Design-Dokument (Abschnitt Waffen),
 * die Radien sind eigene Werte nach der Faustregel „viele kleine Projektile, kleiner Radius“.
 *
 * Die Daten liegen je Paket in einer eigenen Datei (paket1.ts bis paket4.ts). Die id ist die
 * Stelle in WEAPONS und ergibt sich aus der Reihenfolge; Tests suchen Waffen deshalb über den
 * Namen (waffeNamens), nicht über feste Nummern.
 */
import { PAKET1 } from './paket1';
import { PAKET2 } from './paket2';
import { PAKET3 } from './paket3';
import { PAKET4 } from './paket4';
import type { WeaponDef } from './typ';

export * from './typ';

export const WEAPONS: readonly WeaponDef[] = [...PAKET1, ...PAKET2, ...PAKET3, ...PAKET4].map(
  (w, id) => ({ ...w, id }),
);

export function weapon(id: number): WeaponDef {
  return WEAPONS[id] ?? WEAPONS[0]!;
}

/** Waffe nach Namen (für Tests und Daten); wirft, wenn es sie nicht gibt. */
export function waffeNamens(name: string): WeaponDef {
  const w = WEAPONS.find((x) => x.name === name);
  if (!w) throw new Error(`Unbekannte Waffe: ${name}`);
  return w;
}

/**
 * Vorläufig: Welche Waffen die Leiste unten zeigt und der Bot durchprobiert (ids).
 * Schritt 2.8 ersetzt das durch die gezogenen Einmal-Waffen jedes Panzers.
 */
export const LEISTE: readonly number[] = [
  'Knallerbse',
  'Dreierpack',
  'Hüpfer',
  'Beule',
  'Erbsenpistole',
]
  .map((n) => WEAPONS.findIndex((w) => w.name === n))
  .filter((i) => i >= 0);

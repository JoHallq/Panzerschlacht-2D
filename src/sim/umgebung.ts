/**
 * Umgebung eines Matches: normal, Mond oder Dunkelheit („nacht“).
 *
 * Mond: halbe Schwerkraft für Geschosse, fallende Panzer und Kisten, kein Wind. Das Merkmal
 * steht am Gelände (Terrain.mond), denn das Gelände geht überall mit, wo gerechnet wird: in der
 * Welt, in der Flugvorschau des Radars und im Bot, der Flugbahnen ohne Welt vorausrechnet.
 * Nacht: ändert nichts an den Regeln, nur an der Anzeige (render/nacht.ts).
 */
import type { Hasher } from './hash';
import type { World } from './world';

export type Umgebungsart = 'normal' | 'mond' | 'nacht';
export const UMGEBUNGEN: readonly Umgebungsart[] = ['normal', 'mond', 'nacht'];

/** Setzt die Umgebung der Welt und das Merkmal am Gelände. */
export function setzeUmgebung(w: World, art: Umgebungsart): void {
  w.umgebung = art;
  w.terrain.mond = art === 'mond';
}

/**
 * Umgebung und Lava in die Prüfsumme. Ohne beides kommt nichts dazu, so bleiben die Prüfsummen
 * normaler Matches gleich.
 */
export function addUmgebungToHash(w: World, h: Hasher): void {
  if (w.umgebung !== 'normal') h.string(w.umgebung);
  if (w.lava.ab > 0) h.int(w.lava.ab).int(w.lava.hoehe).int(w.lava.gebrannt);
}

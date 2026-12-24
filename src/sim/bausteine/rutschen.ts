/**
 * Rutschen (Bananenschale): Teile, die der Baustein aufteilen als Schale markiert hat
 * (st['rutschen.schale'] = 1), rutschen nach dem ersten Bodenkontakt am Gelände entlang, in
 * Flugrichtung, anfangs so schnell wie sie waagerecht flogen (zwischen tempoMin und tempoMax)
 * und immer langsamer (reibung). Sie explodieren bei Panzerkontakt oder wenn sie zum Stehen
 * kommen. An einer Wand klettern sie hoch. Alle anderen Geschosse der Waffe (die Frucht) verhalten sich wie gewohnt.
 *
 * Werte: reibung (Tempoverlust pro Tick, 1/256 Pixel), tempoMin, tempoMax (1/256 Pixel pro Tick).
 * Zustand: rutschen.schale, rutschen.an, .dir, .acc, .weg (bodenlauf.ts), rutschen.v (Tempo).
 */
import { anWand, laeuft, laufTick, startLauf } from './bodenlauf';
import { zahl } from './hilfe';
import type { Baustein } from './typ';

const PRE = 'rutschen';
/** Sub-Pixel (1/4096) pro Tempo-Einheit (1/256). */
const SUB_PRO_TEMPO = 16;

export const rutschen: Baustein = {
  art: 'rutschen',
  flug(p, ref, umg) {
    if (!laeuft(p, PRE)) return undefined;
    // beim Klettern an einer Wand bremst nichts, sonst bliebe sie dort hängen
    const reibung = anWand(p, PRE, umg.terrain) ? 0 : zahl(ref, 'reibung', 8);
    const v = (p.st['rutschen.v'] ?? 0) - reibung;
    p.st['rutschen.v'] = Math.max(0, v);
    return laufTick(p, umg, PRE, Math.max(0, v), Infinity);
  },
  boden(p, ref) {
    if (p.st['rutschen.schale'] !== 1 || laeuft(p, PRE)) return undefined;
    const v = Math.trunc(Math.abs(p.vx) / SUB_PRO_TEMPO);
    p.st['rutschen.v'] = Math.min(
      Math.max(v, zahl(ref, 'tempoMin', 384)),
      zahl(ref, 'tempoMax', 1280),
    );
    startLauf(p, PRE, p.vx >= 0 ? 1 : -1);
    return 'halt';
  },
};

/** Texte der Trickshots (4.7). */
import type { TrickArt } from '../sim/trickshot';

export const TRICK_TEXTE = {
  schrift: {
    abpraller: 'ABPRALLER!',
    feld: 'DURCH DAS FELD!',
    portal: 'DURCHS PORTAL!',
    kombi: 'KOMBI!',
    weit: 'WEITSCHUSS!',
    luft: 'LUFTNUMMER!',
  } satisfies Record<TrickArt, string>,
  /** Zeile in der Ergebnis-Tabelle. */
  zeile: 'Trickshots',
  /** Streifen im Fortschritt des Ergebnisses. */
  plusXp: (n: number) => `+${n} TRICKSHOT-XP`,
};

/** Bausteine aus Paket 3 (Schritt 2.6). Neue Bausteine hier eintragen. */
import { anhalten } from './anhalten';
import { durchschuss } from './durchschuss';
import { graben } from './graben';
import { leuchtsignal } from './leuchtsignal';
import { spuernase } from './spuernase';
import type { Baustein } from './typ';
import { untergrund } from './untergrund';
import { wuehlen } from './wuehlen';

export const PAKET3_BAUSTEINE: Baustein[] = [
  graben,
  untergrund,
  wuehlen,
  anhalten,
  leuchtsignal,
  spuernase,
  durchschuss,
];

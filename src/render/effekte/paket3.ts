/** Zeichner für Effekte und Geschosse aus Paket 3. Neue Zeichner hier eintragen. */
import { zeichneGraben } from './graben';
import { zeichneLeuchtsignal } from './leuchtsignal';
import type { ZeichnerListe } from './typ';
import { zeichneUntergrund } from './untergrund';
import { zeichneWuehlmaus } from './wuehlen';

export const PAKET3_ZEICHNER: ZeichnerListe = {
  effekte: {
    graben: zeichneGraben,
    untergrund: zeichneUntergrund,
    leuchtsignal: zeichneLeuchtsignal,
  },
  geschosse: { wuehlen: zeichneWuehlmaus },
};

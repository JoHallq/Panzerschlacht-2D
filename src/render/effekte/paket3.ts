/** Zeichner für Effekte und Geschosse aus Paket 3. Neue Zeichner hier eintragen. */
import { zeichneAnhalten } from './anhalten';
import { zeichneDurchschuss } from './durchschuss';
import { zeichneGraben } from './graben';
import { zeichneLeuchtGeschoss, zeichneLeuchtsignal } from './leuchtsignal';
import { zeichneSpuernase } from './spuernase';
import type { ZeichnerListe } from './typ';
import { zeichneUntergrund } from './untergrund';
import { zeichneWuehlmaus } from './wuehlen';

export const PAKET3_ZEICHNER: ZeichnerListe = {
  effekte: {
    graben: zeichneGraben,
    untergrund: zeichneUntergrund,
    leuchtsignal: zeichneLeuchtsignal,
  },
  geschosse: {
    leuchtsignal: zeichneLeuchtGeschoss,
    wuehlen: zeichneWuehlmaus,
    anhalten: zeichneAnhalten,
    spuernase: zeichneSpuernase,
    durchschuss: zeichneDurchschuss,
  },
};

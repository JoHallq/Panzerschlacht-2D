/** Zeichner für Effekte und Geschosse aus Paket 4. Neue Zeichner hier eintragen. */
import { zeichneAmbossfall } from './ambossfall';
import { zeichneBeben } from './beben';
import { zeichneFlammen } from './flammen';
import { zeichneGestankwolke } from './gestankwolke';
import { zeichneKreis } from './kreis';
import { zeichneMaennchen } from './maennchen';
import { zeichnePendeln } from './pendeln';
import { zeichneSchlange, zeichneSchlangenGeschoss } from './schlange';
import type { ZeichnerListe } from './typ';
import { zeichneWaagerecht } from './waagerecht';

export const PAKET4_ZEICHNER: ZeichnerListe = {
  effekte: {
    flammen: zeichneFlammen,
    waagerecht: zeichneWaagerecht,
    kreis: zeichneKreis,
    beben: zeichneBeben,
    schlange: zeichneSchlange,
    pendeln: zeichnePendeln,
    gestankwolke: zeichneGestankwolke,
    ambossfall: zeichneAmbossfall,
  },
  geschosse: {
    schlange: zeichneSchlangenGeschoss,
    maennchen: zeichneMaennchen,
  },
};

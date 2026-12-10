/** Bausteine aus Paket 4 (Schritt 2.7). Neue Bausteine hier eintragen. */
import { ambossfall } from './ambossfall';
import { beben } from './beben';
import { flammen } from './flammen';
import { gestankwolke } from './gestankwolke';
import { kreis } from './kreis';
import { maennchen } from './maennchen';
import { pendeln } from './pendeln';
import { schlange } from './schlange';
import type { Baustein } from './typ';
import { waagerecht } from './waagerecht';

export const PAKET4_BAUSTEINE: Baustein[] = [
  flammen,
  waagerecht,
  kreis,
  beben,
  schlange,
  pendeln,
  gestankwolke,
  ambossfall,
  maennchen,
];

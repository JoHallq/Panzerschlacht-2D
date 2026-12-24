/** Bausteine aus Paket 2 (Schritt 2.5). Neue Bausteine hier eintragen. */
import { aufteilen } from './aufteilen';
import { funken } from './funken';
import { rollen } from './rollen';
import { rutschen } from './rutschen';
import { springen } from './springen';
import type { Baustein } from './typ';

export const PAKET2_BAUSTEINE: Baustein[] = [aufteilen, rollen, rutschen, funken, springen];

/**
 * Alle Verhaltensbausteine, nach art. Jedes Paket trägt seine Bausteine in seiner eigenen
 * Liste ein (paket2.ts bis paket4.ts), damit parallele Arbeit nicht an derselben Zeile hängt.
 */
import type { BausteinRef } from '../weapons';
import { PAKET2_BAUSTEINE } from './paket2';
import { PAKET3_BAUSTEINE } from './paket3';
import { PAKET4_BAUSTEINE } from './paket4';
import type { Baustein } from './typ';

export type { Baustein, BodenErgebnis, Effekt, Umgebung } from './typ';

const ALLE: readonly Baustein[] = [...PAKET2_BAUSTEINE, ...PAKET3_BAUSTEINE, ...PAKET4_BAUSTEINE];

const NACH_ART = new Map<string, Baustein>();
for (const b of ALLE) {
  if (NACH_ART.has(b.art)) throw new Error(`Baustein doppelt: ${b.art}`);
  NACH_ART.set(b.art, b);
}

export function baustein(art: string): Baustein {
  const b = NACH_ART.get(art);
  if (!b) throw new Error(`Unbekannter Baustein: ${art}`);
  return b;
}

/** Die Bausteine einer Waffe mit ihren Werten, in Reihenfolge. */
export function bausteineVon(refs: readonly BausteinRef[] | undefined): [Baustein, BausteinRef][] {
  return (refs ?? []).map((r) => [baustein(r.art), r]);
}

/** Nur für Tests: einen Baustein vorübergehend eintragen. Gibt eine Funktion zum Austragen zurück. */
export function testBaustein(b: Baustein): () => void {
  if (NACH_ART.has(b.art)) throw new Error(`Baustein doppelt: ${b.art}`);
  NACH_ART.set(b.art, b);
  return () => NACH_ART.delete(b.art);
}

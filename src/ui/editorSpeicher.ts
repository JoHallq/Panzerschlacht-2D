/**
 * Die gespeicherten eigenen Maps im Browser: PLAETZE Plätze mit je einem Map-Code. Jeder Zugriff
 * ist abgesichert, kaputte Einträge gelten als leer.
 */
import { mapAusCode } from '../sim/maps';

export const PLAETZE = 6;
export const SCHLUESSEL = 'panzerschlacht.maps';

/** Die Codes der Plätze, null für leer. */
export function ladePlaetze(): (string | null)[] {
  let roh: unknown;
  try {
    roh = JSON.parse(localStorage.getItem(SCHLUESSEL) ?? '[]');
  } catch {
    // ohne Speicher oder mit kaputtem Eintrag sind alle Plätze leer
  }
  const liste: unknown[] = Array.isArray(roh) ? roh : [];
  return Array.from({ length: PLAETZE }, (_, i) => {
    const code = liste[i];
    return typeof code === 'string' && mapAusCode(code) ? code : null;
  });
}

export function speicherePlaetze(plaetze: readonly (string | null)[]): void {
  try {
    localStorage.setItem(SCHLUESSEL, JSON.stringify(plaetze));
  } catch {
    // nicht schlimm
  }
}

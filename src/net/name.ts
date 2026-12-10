/**
 * Spielername im Multiplayer: Bereinigung und Merken im Browser (localStorage, außerhalb der
 * Simulation). Der Name geht im hallo an den Host und steht so in den Lobby-Plätzen.
 */
export const NAME_MAX = 12;
export const STANDARD_NAME = 'SPIELER';
const SCHLUESSEL = 'panzerschlacht-2d.name';

/** Name auf erlaubte Zeichen kürzen (Großbuchstaben, Ziffern, Leerzeichen, Umlaute, Bindestrich). */
export function bereinigeName(text: string): string {
  return text
    .toUpperCase()
    .replace(/[^A-Z0-9ÄÖÜ -]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, NAME_MAX);
}

/** Wie bereinigeName, aber für die Eingabe: Leerzeichen am Ende bleiben, damit man weitertippen kann. */
export function bereinigeNameTippen(text: string): string {
  return text
    .toUpperCase()
    .replace(/[^A-Z0-9ÄÖÜ -]/g, '')
    .replace(/\s+/g, ' ')
    .replace(/^ /, '')
    .slice(0, NAME_MAX);
}

/** Der zuletzt gemerkte Name, sonst „SPIELER“. */
export function gespeicherterName(): string {
  try {
    return bereinigeName(localStorage.getItem(SCHLUESSEL) ?? '') || STANDARD_NAME;
  } catch {
    return STANDARD_NAME; // kein localStorage (Tests, privater Modus)
  }
}

export function speichereName(name: string): void {
  try {
    localStorage.setItem(SCHLUESSEL, bereinigeName(name));
  } catch {
    // nicht schlimm: dann bleibt es beim Standard
  }
}

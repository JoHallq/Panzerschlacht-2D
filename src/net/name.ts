/**
 * Spielername im Multiplayer: Bereinigung und Merken. Der Name liegt im Profil (4.1, localStorage,
 * außerhalb der Simulation) und zusätzlich unter dem alten Schlüssel. Er geht im hallo an den Host
 * und steht so in den Lobby-Plätzen.
 */
import { aktuellesProfil, sichereProfil } from '../profil/aktuell';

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

function alterName(): string {
  try {
    return bereinigeName(localStorage.getItem(SCHLUESSEL) ?? '');
  } catch {
    return ''; // kein localStorage (Tests, privater Modus)
  }
}

/** Der Name des Profils, sonst der zuletzt im Online-Menü gemerkte, sonst „SPIELER“. */
export function gespeicherterName(): string {
  const profilName = bereinigeName(aktuellesProfil().name);
  if (profilName && profilName !== STANDARD_NAME) return profilName;
  return alterName() || STANDARD_NAME;
}

/** Merkt den Namen im Profil und (für alte Stände) unter dem alten Schlüssel. */
export function speichereName(name: string): void {
  const sauber = bereinigeName(name);
  try {
    localStorage.setItem(SCHLUESSEL, sauber);
  } catch {
    // nicht schlimm: dann bleibt es beim Standard
  }
  aktuellesProfil().name = sauber || STANDARD_NAME;
  sichereProfil();
}

/** Beim Start: Hat das Profil noch den Standardnamen, aber es gibt einen alten Namen, gilt der. */
export function uebernehmeAltenNamen(): void {
  const p = aktuellesProfil();
  const alt = alterName();
  if (p.name !== STANDARD_NAME || !alt || alt === STANDARD_NAME) return;
  p.name = alt;
  sichereProfil();
}

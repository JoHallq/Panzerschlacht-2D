/**
 * Das eine Profil der laufenden App: wird beim ersten Zugriff aus dem Browser geladen und danach
 * von allen Stellen (Home, Fortschritt, Name) gemeinsam benutzt, damit keiner das andere überschreibt.
 */
import { ladeProfil, speichereProfil, type Profil } from './profil';

let aktuell: Profil | null = null;

export function aktuellesProfil(): Profil {
  aktuell ??= ladeProfil();
  return aktuell;
}

/** Ersetzt das Profil (Import, Tests) und speichert es. */
export function setzeProfil(p: Profil): void {
  aktuell = p;
  speichereProfil(p);
}

/** Speichert das aktuelle Profil nach einer Änderung. */
export function sichereProfil(): void {
  speichereProfil(aktuellesProfil());
}

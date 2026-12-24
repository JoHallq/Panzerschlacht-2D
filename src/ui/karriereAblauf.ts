/**
 * Der Karriere-Ablauf der App (4.6): von der Weltkarte in eine Mission und am Matchende die
 * Sterne ins Profil. Die App leitet nur weiter; das Match selbst baut matchBau.ts.
 */
import { aktuellesProfil } from '../profil/aktuell';
import type { Mission } from '../karriere/missionen';
import { laufAusMatch, verbucheMission } from '../karriere/sterne';
import type { App } from './app';
import { KarriereScreen } from './karriere';
import { schnellesMatch } from './matchBau';

/** Vom Home-Bildschirm (oder nach einer Mission) auf die Weltkarte der Karriere. */
export function zumKarriere(app: App): void {
  app.art = 'schnell';
  // der Hintergrund ist wieder eine frische Map, nicht das Ende der letzten Mission
  app.matchVorbereiten(schnellesMatch());
  app.karriere = new KarriereScreen(aktuellesProfil, app.mission ?? undefined);
  app.bildschirm = 'karriere';
}

/** Von der Weltkarte: die Mission als Match starten. */
export function missionStarten(app: App, m: Mission): void {
  app.mission = m;
  app.art = 'karriere';
  app.matchVorbereiten(app.naechstesMatch());
  app.bildschirm = 'match';
}

/** Am Matchende einer Mission: Sterne und Münzen ins Profil (der Aufrufer speichert). */
export function missionVerbuchen(app: App): void {
  if (app.art !== 'karriere' || !app.mission) return;
  const lauf = laufAusMatch(app.match, app.spieler.lokal, app.aufgegeben);
  app.missionErgebnis = verbucheMission(aktuellesProfil(), app.mission, lauf);
}

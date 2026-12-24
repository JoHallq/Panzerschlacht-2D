/** Wege vom Startmenü in die Menü-Seiten, zwischen ihnen (Reiter) und zurück. */
import { aktuellesProfil } from '../profil/aktuell';
import { SEITEN, istSeite, type Seite } from '../render/reiter';
import type { App } from './app';
import { Creator } from './creator';
import { Editor } from './editor';
import { ForschungScreen } from './forschung';
import { Garage } from './garage';
import { schnellesMatch } from './matchBau';
import { ProfilScreen } from './profilScreen';
import { TechTreeScreen } from './techTree';
import { speichereEinstellungen, type Einstellungen } from './einstellungen';

/** Eine Seite mit Reiterleiste öffnen, vom Startmenü oder von einer anderen Seite aus. */
export function zuSeite(app: App, seite: Seite): void {
  if (app.bildschirm === seite) return;
  seiteVerlassen(app);
  if (seite === 'karriere') app.zumKarriere();
  else if (seite === 'profil') zumProfil(app);
  else if (seite === 'garage') zumGarage(app);
  else if (seite === 'techtree') zumTechTree(app);
  else if (seite === 'forschung') zumForschung(app);
  else app.bildschirm = 'einstellungen';
}
export function zurStart(app: App): void {
  seiteVerlassen(app);
  app.bildschirm = 'home';
}
/** Was beim Verlassen einer Seite zu übernehmen ist. */
function seiteVerlassen(app: App): void {
  if (app.bildschirm === 'garage') {
    // das neue Aussehen gilt gleich auch für die Vorschau im Hintergrund
    app.garage = null;
    app.aussehenSetzen();
  } else if (app.bildschirm === 'forschung') {
    // die Map im Hintergrund bekommt gleich den neuen eigenen Pool
    app.forschung = null;
    app.matchVorbereiten(schnellesMatch());
  }
}
/** Der Reiter der offenen Seite; null, wenn es hier keine Leiste gibt. */
export function offeneSeite(app: App): Seite | null {
  return istSeite(app.bildschirm) ? app.bildschirm : null;
}
/** Bei einer offenen Rückfrage (Kauf, Profil ersetzen) lassen sich die Reiter nicht wechseln. */
export function reiterFrei(app: App): boolean {
  if (app.bildschirm === 'forschung') return app.forschung?.frage === null;
  if (app.bildschirm === 'profil') return app.profilScreen?.stufe === 'start';
  return offeneSeite(app) !== null;
}
/** Tab-Taste: zur nächsten (1) oder vorigen (-1) Seite. */
export function naechsteSeite(app: App, richtung: 1 | -1): void {
  const seite = offeneSeite(app);
  if (!seite || !reiterFrei(app)) return;
  const i = (SEITEN.indexOf(seite) + richtung + SEITEN.length) % SEITEN.length;
  zuSeite(app, SEITEN[i]!);
}
function zumGarage(app: App): void {
  app.garage = new Garage();
  app.bildschirm = 'garage';
}
function zumTechTree(app: App): void {
  app.techTree = new TechTreeScreen(aktuellesProfil());
  app.bildschirm = 'techtree';
}
function zumForschung(app: App): void {
  app.forschung = new ForschungScreen();
  app.bildschirm = 'forschung';
}
export function zumCreator(app: App): void {
  app.creator = new Creator(structuredClone(app.einstellungen));
  app.bildschirm = 'creator';
}
/** Vom Game Creator in den Map-Editor; der Creator bleibt dahinter offen. */
export function zumEditor(app: App): void {
  app.editor ??= new Editor();
  if (app.creator) app.editor.oeffnen(app.creator.e);
  app.bildschirm = 'editor';
}
/** Zurück zum Game Creator; mit uebernehmen spielt er die gezeichnete Map. */
export function editorVerlassen(app: App, uebernehmen: boolean): void {
  app.editor?.zeigerOben();
  if (uebernehmen && app.creator && app.editor) {
    app.creator.e.mapArt = 'code';
    app.creator.e.mapCode = app.editor.code;
    speichereEinstellungen(app.creator.e);
  }
  app.bildschirm = 'creator';
}
/** Aus dem Game Creator: Einstellungen merken und das eigene Match starten. */
export function eigenesMatchStarten(app: App, e: Einstellungen): void {
  app.einstellungen = e;
  speichereEinstellungen(e);
  app.art = 'eigen';
  app.matchVorbereiten(app.naechstesMatch());
  app.bildschirm = 'match';
}
function zumProfil(app: App): void {
  app.profilScreen = new ProfilScreen();
  app.bildschirm = 'profil';
}

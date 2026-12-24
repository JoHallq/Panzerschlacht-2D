/**
 * Die Bildschirme außerhalb des Matches: welche Knöpfe sie haben, was ein Klick und was eine Taste
 * auslöst. Die Ereignisse selbst meldet eingabe.ts an.
 */
import { PAUSE_KNOPF, ergebnisKnoepfe, pauseKnoepfe, type Knopf } from '../render/menu';
import { chatKnoepfe } from '../render/chat';
import { MENUE_PUNKTE, type MenuePunkt } from '../render/home';
import { istSeite, reiterKnoepfe } from '../render/reiter';
import { singleplayerKnoepfe } from '../render/singleplayer';
import { TON_Y_EINSTELLUNGEN, TON_Y_PAUSE, tonKnoepfe } from '../render/ton';
import { klang } from '../audio/klang';
import type { Regler } from '../audio/lautstaerke';
import type { BotLevel } from '../bot/bot';
import type { App } from './app';
import type { CreatorAktion } from './creator';
import type { EditorAktion } from './editor';
import type { KarriereAktion } from './karriere';
import { ergebnisLayoutFuer } from './ergebnisAnsicht';
import type { LobbyAktion } from './lobbyScreen';
import type { OnlineAktion } from './onlineMenue';
import { LAYOUTS } from './layouts';
import { tasteImMatch } from './eingabeTasten';
import {
  editorVerlassen,
  eigenesMatchStarten,
  naechsteSeite,
  offeneSeite,
  reiterFrei,
  zuSeite,
  zumCreator,
  zumEditor,
  zurStart,
} from './menueWege';
import { VOLLBILD_KNOPF } from '../render/touch';
import { istTouch } from '../render/touchModus';
import { vollbildMoeglich, vollbildUmschalten } from './vollbild';

/** Knöpfe des aktuellen Bildschirms. */
export function bildschirmKnoepfe(app: App): Knopf[] {
  const eigene = eigeneKnoepfe(app);
  return reiterFrei(app) ? [...reiterKnoepfe(), ...eigene] : eigene;
}

function eigeneKnoepfe(app: App): Knopf[] {
  switch (app.bildschirm) {
    case 'home':
      return [...LAYOUTS.home, ...vollbildKnoepfe()];
    case 'singleplayer':
      return singleplayerKnoepfe(LAYOUTS.singleplayer);
    case 'einstellungen':
      return [...tonKnoepfe(TON_Y_EINSTELLUNGEN), ...vollbildKnoepfe()];
    case 'profil':
      return app.profilScreen?.knoepfe() ?? [];
    case 'pause':
      return [...pauseKnoepfe(LAYOUTS.pause), ...tonKnoepfe(TON_Y_PAUSE), ...vollbildKnoepfe()];
    case 'ergebnis':
      return ergebnisKnoepfe(ergebnisLayoutFuer(app));
    case 'match':
      return app.chat ? [PAUSE_KNOPF, ...chatKnoepfe()] : [PAUSE_KNOPF];
    case 'creator':
      return app.creator?.knoepfe() ?? [];
    case 'editor':
      return app.editor?.knoepfe() ?? [];
    case 'garage':
      return app.garage?.knoepfe() ?? [];
    case 'techtree':
      return app.techTree?.knoepfe() ?? [];
    case 'forschung':
      return app.forschung?.knoepfe() ?? [];
    case 'karriere':
      return app.karriere?.knoepfe() ?? [];
    case 'online':
      return app.onlineMenue?.knoepfe() ?? [];
    case 'lobby':
      return app.lobby?.knoepfe() ?? [];
    case 'abbruch':
      return [LAYOUTS.abbruch.zurueck];
  }
}

/** Vollbild gibt es nur auf Touch-Geräten, deren Browser es kann. */
function vollbildKnoepfe(): Knopf[] {
  return istTouch() && vollbildMoeglich() ? [VOLLBILD_KNOPF] : [];
}

/** Ein Knopf wurde angeklickt: je nach Bildschirm weiterleiten. */
export function knopfGeklickt(app: App, id: string): void {
  const [regler, richtung] = id.split(':');
  const tonRegler = regler === 'ton' || regler === 'musik';
  if (tonRegler) klang.verstelle(regler as Regler, richtung === '+' ? 1 : -1);
  // jeder Knopf klickt leise; nach dem Verstellen, damit man die neue Lautstärke hört
  klang.klick();
  if (tonRegler) return;
  if (id === 'vollbild') {
    void vollbildUmschalten();
    app.hover = null;
    return;
  }
  if (id.startsWith('tab:')) {
    const ziel = id.slice(4);
    if (istSeite(ziel)) zuSeite(app, ziel);
    else zurStart(app);
    app.hover = null;
    return;
  }
  if (app.bildschirm === 'creator') {
    creatorErgebnis(app, app.creator?.klick(id) ?? null);
    return;
  }
  if (app.bildschirm === 'editor') {
    editorErgebnis(app, app.editor?.klick(id) ?? null);
    return;
  }
  if (app.bildschirm === 'garage') {
    app.garage?.klick(id);
    app.hover = null;
    return;
  }
  if (app.bildschirm === 'techtree') {
    app.techTree?.klick(id);
    app.hover = null;
    return;
  }
  if (app.bildschirm === 'forschung') {
    app.forschung?.klick(id);
    app.hover = null;
    return;
  }
  if (app.bildschirm === 'karriere') {
    karriereErgebnis(app, app.karriere?.klick(id) ?? null);
    return;
  }
  if (app.bildschirm === 'profil') {
    app.profilScreen?.klick(id);
    app.hover = null;
    return;
  }
  if (app.bildschirm === 'online') {
    onlineErgebnis(app, app.onlineMenue?.klick(id) ?? null);
    return;
  }
  if (app.bildschirm === 'lobby') {
    lobbyErgebnis(app, app.lobby?.klick(id) ?? null);
    return;
  }
  if (app.chat && id === 'chat') {
    app.chat.umschalten();
    app.spieler.leisteOffen = null;
    app.hover = null;
    return;
  }
  if (app.bildschirm === 'home') menuePunktOeffnen(app, id as MenuePunkt);
  else if (id === 'zurueck') app.bildschirm = 'home';
  else if (id === 'spielen') app.starten();
  else if (id === 'eigenes') zumCreator(app);
  else if (id.startsWith('stufe:')) app.stufeSetzen(id.slice(6) as BotLevel);
  else if (id === 'weiter') app.weiter();
  else if (id === 'aufgeben') app.aufgeben();
  else if (id === 'nochmal') app.nochmal();
  else if (id === 'menue' && app.art === 'karriere') app.zumKarriere();
  else if (id === 'menue' || id === 'abbruchMenue') app.zumMenue();
  else if (id === 'pause') app.pausieren();
  app.hover = null;
}

/** Ein Punkt des Startmenüs. */
function menuePunktOeffnen(app: App, id: MenuePunkt): void {
  app.startWahl = id;
  if (istSeite(id)) zuSeite(app, id);
  else if (id === 'multiplayer') app.zumOnline();
  else app.bildschirm = 'singleplayer';
}

/** Was der Game Creator nach Klick oder Taste will: spielen, zurück oder nichts. */
function creatorErgebnis(app: App, r: CreatorAktion): void {
  if (r === 'start' && app.creator) eigenesMatchStarten(app, app.creator.e);
  else if (r === 'editor') zumEditor(app);
  else if (r === 'zurueck') {
    // die Änderungen gelten auch für die nächste Online-Lobby
    if (app.creator) app.einstellungen = app.creator.e;
    app.bildschirm = 'singleplayer';
  }
  app.hover = null;
}

/** Was der Map-Editor will: zurück zum Creator, mit oder ohne die Map. */
function editorErgebnis(app: App, r: EditorAktion): void {
  if (r) editorVerlassen(app, r === 'uebernehmen');
  app.hover = null;
}

/** Was die Weltkarte will: Mission starten, zurück oder nichts. */
function karriereErgebnis(app: App, r: KarriereAktion): void {
  if (r === 'zurueck') zurStart(app);
  else if (r) app.missionStarten(r.start);
  app.hover = null;
}

/** Was das Online-Menü will: Match eröffnen, beitreten oder zurück. */
function onlineErgebnis(app: App, r: OnlineAktion): void {
  if (r === 'hosten') void app.onlineHosten();
  else if (r === 'beitreten') void app.onlineBeitreten();
  else if (r === 'zurueck') app.bildschirm = 'home';
  app.hover = null;
}

/** Was die Lobby will: nur zurück (Start und Bereit gehen über die Lobby selbst). */
function lobbyErgebnis(app: App, r: LobbyAktion): void {
  if (r === 'zurueck') app.lobbyVerlassen();
  app.hover = null;
}

/** Kürzel im Startmenü. */
const START_TASTEN: Record<string, MenuePunkt> = {
  o: 'multiplayer',
  k: 'karriere',
  p: 'profil',
  g: 'garage',
  t: 'techtree',
  f: 'forschung',
};

/** Wird hier gerade Text getippt? Dann gehört auch das M zum Text. */
function tippt(app: App): boolean {
  switch (app.bildschirm) {
    case 'online':
    case 'forschung':
      return true;
    case 'match':
      return app.chat?.offen === true;
    case 'creator':
      return app.creator?.e.mapArt === 'code';
    case 'lobby': {
      const q = app.lobby?.quelle;
      return !!q?.istHost && q.zustand?.einstellungen.mapArt === 'code';
    }
    default:
      return false;
  }
}

/** Taste auf einem Bildschirm; true, wenn sie benutzt wurde (kein Browser-Standard). In Menüs klickt sie. */
export function tasteImMenue(app: App, e: KeyboardEvent, taste: string): boolean {
  const imMenue = app.bildschirm !== 'match';
  const benutzt = tasteAusfuehren(app, e, taste);
  if (benutzt && imMenue && !e.repeat && !UMSCHALTER.includes(taste)) klang.klick();
  return benutzt;
}

const UMSCHALTER = ['Shift', 'Control', 'Alt', 'AltGraph', 'Meta', 'CapsLock'];

function tasteAusfuehren(app: App, e: KeyboardEvent, taste: string): boolean {
  // M schaltet überall stumm, außer wo getippt wird
  if (taste === 'm' && !e.ctrlKey && !e.metaKey && !e.altKey && !tippt(app)) {
    if (!e.repeat) klang.stummUmschalten();
    return true;
  }
  if (taste === 'Tab' && offeneSeite(app)) {
    naechsteSeite(app, e.shiftKey ? -1 : 1);
    return true;
  }
  let benutzt = false;
  switch (app.bildschirm) {
    case 'home':
      benutzt = true;
      if (taste === 'Enter' || taste === ' ') {
        if (!e.repeat) menuePunktOeffnen(app, app.startWahl);
      } else if (taste === 'ArrowUp' || taste === 'ArrowDown') {
        const n = MENUE_PUNKTE.length;
        const i = MENUE_PUNKTE.indexOf(app.startWahl) + (taste === 'ArrowDown' ? 1 : n - 1);
        app.startWahl = MENUE_PUNKTE[i % n]!;
      } else if (taste in START_TASTEN) menuePunktOeffnen(app, START_TASTEN[taste]!);
      else benutzt = false;
      break;
    case 'singleplayer':
      benutzt = true;
      if (taste === 'Enter' || taste === ' ') {
        if (!e.repeat) app.starten();
      } else if (taste === 'e') zumCreator(app);
      else if (taste === 'ArrowLeft') app.stufeVerschieben(-1);
      else if (taste === 'ArrowRight') app.stufeVerschieben(1);
      else if (taste === 'Escape' || taste === 'Backspace') app.bildschirm = 'home';
      else benutzt = false;
      break;
    case 'einstellungen':
      benutzt = taste === 'Escape' || taste === 'Backspace';
      if (benutzt) zurStart(app);
      break;
    case 'profil': {
      const r =
        e.repeat || e.ctrlKey || e.metaKey ? null : (app.profilScreen?.taste(e.key) ?? null);
      benutzt = !e.ctrlKey && !e.metaKey;
      if (r === 'zurueck') zurStart(app);
      break;
    }
    case 'creator': {
      const r = e.repeat || e.ctrlKey || e.metaKey ? null : (app.creator?.taste(e.key) ?? null);
      benutzt = r !== null;
      creatorErgebnis(app, r);
      break;
    }
    case 'editor': {
      const zuruecknehmen = (e.ctrlKey || e.metaKey) && taste === 'z';
      if (zuruecknehmen) app.editor?.rueckgaengig();
      if (taste === 'Escape' && !e.repeat) editorErgebnis(app, 'zurueck');
      benutzt = zuruecknehmen || taste === 'Escape';
      break;
    }
    case 'garage': {
      const r =
        e.repeat && (taste === 'Escape' || taste === 'Enter')
          ? null
          : (app.garage?.taste(taste) ?? null);
      benutzt = taste.startsWith('Arrow') || taste === 'Escape' || taste === 'Enter';
      if (r === 'zurueck') zurStart(app);
      break;
    }
    case 'karriere': {
      const r = e.repeat ? null : (app.karriere?.taste(e.key) ?? null);
      benutzt = e.key === 'Enter' || e.key === 'Escape' || e.key.startsWith('Arrow');
      karriereErgebnis(app, r);
      break;
    }
    case 'techtree':
      benutzt = true;
      if (app.techTree?.taste(e.key) === 'zurueck') {
        zurStart(app);
        app.hover = null;
      } else benutzt = false;
      break;
    case 'forschung':
      // Buchstaben gehen in die Suche; Strg+V und die F-Tasten bleiben beim Browser
      benutzt = !e.ctrlKey && !e.metaKey && e.key !== 'Tab' && !/^F\d+$/.test(e.key);
      if (!benutzt || (e.repeat && e.key.length === 1)) break;
      if (app.forschung?.taste(e.key) === 'zurueck') zurStart(app);
      break;
    case 'online': {
      const r = e.repeat || e.ctrlKey || e.metaKey ? null : (app.onlineMenue?.taste(e.key) ?? null);
      benutzt = !e.ctrlKey && !e.metaKey;
      onlineErgebnis(app, r);
      break;
    }
    case 'lobby': {
      const r = e.repeat || e.ctrlKey || e.metaKey ? null : (app.lobby?.taste(e.key) ?? null);
      benutzt =
        !e.ctrlKey &&
        !e.metaKey &&
        (e.key === 'Enter' || e.key === 'Escape' || e.key === 'Backspace');
      lobbyErgebnis(app, r);
      break;
    }
    case 'match':
      benutzt = tasteImMatch(app, e, taste);
      break;
    case 'pause':
      benutzt = true;
      if (taste === 'Escape' || taste === 'Enter') app.weiter();
      else benutzt = false;
      break;
    case 'abbruch':
      benutzt = taste === 'Enter' || taste === 'Escape';
      if (benutzt) app.zumMenue();
      break;
    case 'ergebnis':
      benutzt = true;
      if (taste === 'Enter') {
        if (!e.repeat) app.nochmal();
      } else if (taste === 'Escape') {
        if (app.art === 'karriere') app.zumKarriere();
        else app.zumMenue();
      } else benutzt = false;
      break;
  }
  return benutzt;
}

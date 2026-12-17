import type { BotLevel } from '../bot/bot';
import {
  PAUSE_KNOPF,
  ergebnisKnoepfe,
  knopfTreffer,
  pauseKnoepfe,
  type Knopf,
} from '../render/menu';
import { homeKnoepfe } from '../render/home';
import { chatKnoepfe } from '../render/chat';
import { imRaster } from '../render/waffenRaster';
import { waffenListe } from '../sim/vorrat';
import type { Stage } from '../render/stage';
import type { App } from './app';
import type { CreatorAktion } from './creator';
import type { GarageAktion } from './garage';
import type { KarriereAktion } from './karriere';
import { ergebnisLayoutFuer } from './ergebnisAnsicht';
import type { LobbyAktion } from './lobbyScreen';
import type { OnlineAktion } from './onlineMenue';
import { LAYOUTS } from './layouts';
import { fokusPanzer } from './matchAnsicht';
import { mausImMatch, zielenMitMaus } from './eingabeMaus';
import { tasteImMatch } from './eingabeTasten';
import { rasterVon } from './leiste';

/** Maus und Tastatur: je nach Bildschirm Knopf-Klicks, Zielen und Tasten. */
export class Eingabe {
  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly stage: Stage,
    private readonly app: App,
  ) {}

  /** Alle Ereignisse anmelden. */
  anmelden(): void {
    const { canvas, app } = this;
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    canvas.addEventListener('mousedown', (e) => this.mausUnten(e));
    // Mausrad über dem Waffen-Raster blättert die Zeilen
    canvas.addEventListener(
      'wheel',
      (e) => {
        if (app.bildschirm !== 'match') return;
        const w = this.stage.zuWelt(e.clientX, e.clientY);
        const t = fokusPanzer(app);
        if (app.spieler.leisteOffen !== 'waffen' || !imRaster(rasterVon(app, t), w.x, w.y)) return;
        app.spieler.waffenBlaettern(e.deltaY > 0 ? 1 : -1, waffenListe(t).length);
        e.preventDefault();
      },
      { passive: false },
    );
    window.addEventListener('mousemove', (e) => this.mausBewegt(e));
    window.addEventListener('mouseup', () => {
      app.spieler.zielenAktiv = false;
    });
    window.addEventListener('keydown', (e) => this.tasteUnten(e));
    // Map-Code im Game Creator, Match-Code im Online-Menü und Map-Code in der Lobby einfügen (Strg+V)
    window.addEventListener('paste', (e) => {
      const text = e.clipboardData?.getData('text') ?? '';
      if (app.bildschirm === 'creator') app.creator?.einfuegen(text);
      else if (app.bildschirm === 'profil') app.profilScreen?.einfuegen(text);
      else if (app.bildschirm === 'online') app.onlineMenue?.einfuegen(text);
      else if (app.bildschirm === 'lobby') app.lobby?.einfuegen(text);
    });
    window.addEventListener('keyup', (e) => {
      app.spieler.gedrueckt.delete(e.key.toLowerCase());
    });
    // Fenster verlassen: im Match automatisch pausieren
    window.addEventListener('blur', () => {
      app.spieler.gedrueckt.clear();
      // online läuft das Match weiter, ein Menü beim Fensterwechsel stört nur
      if (app.art !== 'online') app.pausieren();
    });
  }

  /** Knöpfe des aktuellen Bildschirms. */
  private knoepfe(): Knopf[] {
    switch (this.app.bildschirm) {
      case 'home':
        return homeKnoepfe(LAYOUTS.home);
      case 'profil':
        return this.app.profilScreen?.knoepfe() ?? [];
      case 'pause':
        return pauseKnoepfe(LAYOUTS.pause);
      case 'ergebnis':
        return ergebnisKnoepfe(ergebnisLayoutFuer(this.app));
      case 'match':
        return this.app.chat ? [PAUSE_KNOPF, ...chatKnoepfe(this.app.chat.offen)] : [PAUSE_KNOPF];
      case 'creator':
        return this.app.creator?.knoepfe() ?? [];
      case 'garage':
        return this.app.garage?.knoepfe() ?? [];
      case 'techtree':
        return this.app.techTree?.knoepfe() ?? [];
      case 'forschung':
        return this.app.forschung?.knoepfe() ?? [];
      case 'karriere':
        return this.app.karriere?.knoepfe() ?? [];
      case 'online':
        return this.app.onlineMenue?.knoepfe() ?? [];
      case 'lobby':
        return this.app.lobby?.knoepfe() ?? [];
      case 'abbruch':
        return [LAYOUTS.abbruch.zurueck];
    }
  }

  private knopfGeklickt(id: string): void {
    const app = this.app;
    if (app.bildschirm === 'creator') {
      this.creatorErgebnis(app.creator?.klick(id) ?? null);
      return;
    }
    if (app.bildschirm === 'garage') {
      this.garageErgebnis(app.garage?.klick(id) ?? null);
      return;
    }
    if (app.bildschirm === 'techtree') {
      if (app.techTree?.klick(id) === 'zurueck') app.bildschirm = 'home';
      app.hover = null;
      return;
    }
    if (app.bildschirm === 'forschung') {
      if (app.forschung?.klick(id) === 'zurueck') app.forschungVerlassen();
      app.hover = null;
      return;
    }
    if (app.bildschirm === 'karriere') {
      this.karriereErgebnis(app.karriere?.klick(id) ?? null);
      return;
    }
    if (app.bildschirm === 'profil') {
      if (app.profilScreen?.klick(id) === 'zurueck') app.bildschirm = 'home';
      app.hover = null;
      return;
    }
    if (app.bildschirm === 'online') {
      this.onlineErgebnis(app.onlineMenue?.klick(id) ?? null);
      return;
    }
    if (app.bildschirm === 'lobby') {
      this.lobbyErgebnis(app.lobby?.klick(id) ?? null);
      return;
    }
    if (app.chat && (id === 'chat' || id.startsWith('chat:'))) {
      if (id === 'chat') app.chat.umschalten();
      else app.chat.waehle(Number(id.slice(5)));
      app.hover = null;
      return;
    }
    if (id === 'profil') app.zumProfil();
    else if (id === 'spielen') app.starten();
    else if (id === 'eigenes') app.zumCreator();
    else if (id === 'techtree') app.zumTechTree();
    else if (id === 'karriere') app.zumKarriere();
    else if (id === 'online') app.zumOnline();
    else if (id === 'garage') app.zumGarage();
    else if (id === 'forschung') app.zumForschung();
    else if (id.startsWith('stufe:')) app.stufeSetzen(id.slice(6) as BotLevel);
    else if (id === 'weiter') app.weiter();
    else if (id === 'aufgeben') app.aufgeben();
    else if (id === 'nochmal') app.nochmal();
    else if (id === 'menue' && app.art === 'karriere') app.zumKarriere();
    else if (id === 'menue' || id === 'abbruchMenue') app.zumMenue();
    else if (id === 'pause') app.pausieren();
    app.hover = null;
  }

  /** Was der Game Creator nach Klick oder Taste will: spielen, zurück oder nichts. */
  private creatorErgebnis(r: CreatorAktion): void {
    const app = this.app;
    if (r === 'start' && app.creator) app.eigenesMatchStarten(app.creator.e);
    else if (r === 'zurueck') app.bildschirm = 'home';
    app.hover = null;
  }

  /** Was die Weltkarte will: Mission starten, zurück oder nichts. */
  private karriereErgebnis(r: KarriereAktion): void {
    const app = this.app;
    if (r === 'zurueck') app.bildschirm = 'home';
    else if (r) app.missionStarten(r.start);
    app.hover = null;
  }

  /** Was die Garage will: zurück zum Home-Bildschirm oder nichts. */
  private garageErgebnis(r: GarageAktion): void {
    if (r === 'zurueck') this.app.garageVerlassen();
    this.app.hover = null;
  }

  /** Was das Online-Menü will: Match eröffnen, beitreten oder zurück. */
  private onlineErgebnis(r: OnlineAktion): void {
    const app = this.app;
    if (r === 'hosten') void app.onlineHosten();
    else if (r === 'beitreten') void app.onlineBeitreten();
    else if (r === 'zurueck') app.bildschirm = 'home';
    app.hover = null;
  }

  /** Was die Lobby will: nur zurück (Start und Bereit gehen über die Lobby selbst). */
  private lobbyErgebnis(r: LobbyAktion): void {
    if (r === 'zurueck') this.app.lobbyVerlassen();
    this.app.hover = null;
  }

  private mausUnten(e: MouseEvent): void {
    const { app } = this;
    if (e.button === 2 && app.bildschirm === 'forschung') {
      const r = this.stage.zuWelt(e.clientX, e.clientY);
      const k = knopfTreffer(this.knoepfe(), r.x, r.y);
      if (k) app.forschung?.rechtsklick(k.id);
      return;
    }
    if (e.button !== 0) return;
    const w = this.stage.zuWelt(e.clientX, e.clientY);
    const k = knopfTreffer(this.knoepfe(), w.x, w.y);
    if (k) {
      this.knopfGeklickt(k.id);
      return;
    }
    if (app.bildschirm === 'match') mausImMatch(app, w);
  }

  private mausBewegt(e: MouseEvent): void {
    const { app } = this;
    const w = this.stage.zuWelt(e.clientX, e.clientY);
    if (app.spieler.zielenAktiv) zielenMitMaus(app, w);
    app.hover = knopfTreffer(this.knoepfe(), w.x, w.y)?.id ?? null;
    this.canvas.style.cursor = app.hover ? 'pointer' : '';
  }

  private tasteUnten(e: KeyboardEvent): void {
    const { app } = this;
    const taste = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    let benutzt = false;
    switch (app.bildschirm) {
      case 'home':
        benutzt = true;
        if (taste === 'Enter' || taste === ' ') {
          if (!e.repeat) app.starten();
        } else if (taste === 'e') app.zumCreator();
        else if (taste === 't') app.zumTechTree();
        else if (taste === 'k') app.zumKarriere();
        else if (taste === 'o') app.zumOnline();
        else if (taste === 'g') app.zumGarage();
        else if (taste === 'f') app.zumForschung();
        else if (taste === 'p') app.zumProfil();
        else if (taste === 'ArrowLeft') app.stufeVerschieben(-1);
        else if (taste === 'ArrowRight') app.stufeVerschieben(1);
        else benutzt = false;
        break;
      case 'profil': {
        const r =
          e.repeat || e.ctrlKey || e.metaKey ? null : (app.profilScreen?.taste(e.key) ?? null);
        benutzt = !e.ctrlKey && !e.metaKey;
        if (r === 'zurueck') app.bildschirm = 'home';
        break;
      }
      case 'creator': {
        const r = e.repeat || e.ctrlKey || e.metaKey ? null : (app.creator?.taste(e.key) ?? null);
        benutzt = r !== null;
        this.creatorErgebnis(r);
        break;
      }
      case 'garage': {
        const r =
          e.repeat && (taste === 'Escape' || taste === 'Enter')
            ? null
            : (app.garage?.taste(taste) ?? null);
        benutzt = taste.startsWith('Arrow') || taste === 'Escape' || taste === 'Enter';
        this.garageErgebnis(r);
        break;
      }
      case 'karriere': {
        const r = e.repeat ? null : (app.karriere?.taste(e.key) ?? null);
        benutzt = e.key === 'Enter' || e.key === 'Escape' || e.key.startsWith('Arrow');
        this.karriereErgebnis(r);
        break;
      }
      case 'techtree':
        benutzt = true;
        if (app.techTree?.taste(e.key) === 'zurueck') {
          app.bildschirm = 'home';
          app.hover = null;
        } else benutzt = false;
        break;
      case 'forschung':
        benutzt = true;
        if (app.forschung?.taste(e.key) === 'zurueck') app.forschungVerlassen();
        else if (e.key === 'Tab') benutzt = false;
        break;
      case 'online': {
        const r =
          e.repeat || e.ctrlKey || e.metaKey ? null : (app.onlineMenue?.taste(e.key) ?? null);
        benutzt = !e.ctrlKey && !e.metaKey;
        this.onlineErgebnis(r);
        break;
      }
      case 'lobby': {
        const r = e.repeat || e.ctrlKey || e.metaKey ? null : (app.lobby?.taste(e.key) ?? null);
        benutzt =
          !e.ctrlKey &&
          !e.metaKey &&
          (e.key === 'Enter' || e.key === 'Escape' || e.key === 'Backspace');
        this.lobbyErgebnis(r);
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
    if (benutzt) e.preventDefault();
  }
}

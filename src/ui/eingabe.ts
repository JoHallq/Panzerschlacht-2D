import type { BotLevel } from '../bot/bot';
import { imZielkreis, normWinkel, zielAusPunkt } from '../render/aim';
import {
  PAUSE_KNOPF,
  ergebnisKnoepfe,
  homeKnoepfe,
  knopfTreffer,
  pauseKnoepfe,
  type Knopf,
} from '../render/menu';
import { panelTreffer } from '../render/panel';
import type { Stage } from '../render/stage';
import { blaettern, sichtbareWaffen } from './waffenSeite';
import type { App } from './app';
import type { CreatorAktion } from './creator';
import { LAYOUTS } from './matchAnsicht';
import { MENSCH } from './spieler';

/** Tasten im Match: A/D fahren, ←/→ Winkel (mit Umschalt fein), ↑/↓ Kraft, 1–5 Waffe, Q/E Waffenseite, Leertaste schießen. */
const STEUERUNG = [
  'a',
  'd',
  'ArrowLeft',
  'ArrowRight',
  'ArrowUp',
  'ArrowDown',
  ' ',
  '1',
  '2',
  '3',
  '4',
  '5',
  'q',
  'e',
];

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
    window.addEventListener('mousemove', (e) => this.mausBewegt(e));
    window.addEventListener('mouseup', () => {
      app.spieler.zielenAktiv = false;
    });
    window.addEventListener('keydown', (e) => this.tasteUnten(e));
    // Map-Code im Game Creator einfügen (Strg+V)
    window.addEventListener('paste', (e) => {
      if (app.bildschirm === 'creator')
        app.creator?.einfuegen(e.clipboardData?.getData('text') ?? '');
    });
    window.addEventListener('keyup', (e) => {
      app.spieler.gedrueckt.delete(e.key.toLowerCase());
    });
    // Fenster verlassen: im Match automatisch pausieren
    window.addEventListener('blur', () => {
      app.spieler.gedrueckt.clear();
      app.pausieren();
    });
  }

  /** Knöpfe des aktuellen Bildschirms. */
  private knoepfe(): Knopf[] {
    switch (this.app.bildschirm) {
      case 'home':
        return homeKnoepfe(LAYOUTS.home);
      case 'pause':
        return pauseKnoepfe(LAYOUTS.pause);
      case 'ergebnis':
        return ergebnisKnoepfe(LAYOUTS.ergebnis);
      case 'match':
        return [PAUSE_KNOPF];
      case 'creator':
        return this.app.creator?.knoepfe() ?? [];
    }
  }

  private knopfGeklickt(id: string): void {
    const app = this.app;
    if (app.bildschirm === 'creator') {
      this.creatorErgebnis(app.creator?.klick(id) ?? null);
      return;
    }
    if (id === 'spielen') app.starten();
    else if (id === 'eigenes') app.zumCreator();
    else if (id.startsWith('stufe:')) app.stufeSetzen(id.slice(6) as BotLevel);
    else if (id === 'weiter') app.weiter();
    else if (id === 'aufgeben') app.aufgeben();
    else if (id === 'nochmal') app.nochmal();
    else if (id === 'menue') app.zumMenue();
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

  private zielenMitMaus(e: MouseEvent): void {
    const { app } = this;
    if (!app.ichDran()) return;
    const w = this.stage.zuWelt(e.clientX, e.clientY);
    const t = app.match.world.tank(MENSCH)!;
    Object.assign(app.spieler.zielVon(t.id), zielAusPunkt(app.spieler.ansicht(t), w.x, w.y));
  }

  private mausUnten(e: MouseEvent): void {
    if (e.button !== 0) return;
    const { app } = this;
    const w = this.stage.zuWelt(e.clientX, e.clientY);
    const k = knopfTreffer(this.knoepfe(), w.x, w.y);
    if (k) {
      this.knopfGeklickt(k.id);
      return;
    }
    if (app.bildschirm !== 'match') return;
    const p = panelTreffer(LAYOUTS.panel, w.x, w.y);
    if (p) {
      if (!app.ichDran()) return;
      if (p.art === 'waffe') {
        const w = sichtbareWaffen()[p.index];
        if (w !== undefined) app.spieler.waffeWaehlen(MENSCH, w);
      } else if (p.art === 'feuer') app.spieler.feuern = true;
      return;
    }
    if (
      app.ichDran() &&
      imZielkreis(app.spieler.ansicht(app.match.world.tank(MENSCH)!), w.x, w.y)
    ) {
      app.spieler.zielenAktiv = true;
      this.zielenMitMaus(e);
    }
  }

  private mausBewegt(e: MouseEvent): void {
    const { app } = this;
    if (app.spieler.zielenAktiv) this.zielenMitMaus(e);
    const w = this.stage.zuWelt(e.clientX, e.clientY);
    app.hover = knopfTreffer(this.knoepfe(), w.x, w.y)?.id ?? null;
    this.canvas.style.cursor = app.hover ? 'pointer' : '';
  }

  private tasteImMatch(e: KeyboardEvent, taste: string): boolean {
    const { app } = this;
    if (taste === 'Escape') {
      app.pausieren();
      return true;
    }
    if (!STEUERUNG.includes(taste)) return false;
    // Blättern geht immer, auch wenn gerade ein anderer dran ist
    if (taste === 'q' || taste === 'e') {
      blaettern(taste === 'q' ? -1 : 1);
      return true;
    }
    if (!app.ichDran()) return true;
    const sp = app.spieler;
    const id = MENSCH;
    const z = sp.zielVon(id);
    const schritt = e.shiftKey ? 0.1 : 1;
    switch (taste) {
      case 'a':
      case 'd':
        sp.gedrueckt.add(taste);
        break;
      case 'ArrowLeft':
        z.winkel = normWinkel(z.winkel + schritt);
        break;
      case 'ArrowRight':
        z.winkel = normWinkel(z.winkel - schritt);
        break;
      case 'ArrowUp':
        z.kraft = Math.min(100, z.kraft + 1);
        break;
      case 'ArrowDown':
        z.kraft = Math.max(0, z.kraft - 1);
        break;
      case ' ':
        if (!e.repeat) sp.feuern = true;
        break;
      default: {
        const w = sichtbareWaffen()[Number(taste) - 1];
        if (w !== undefined) sp.waffeWaehlen(id, w);
      }
    }
    return true;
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
        else if (taste === 'ArrowLeft') app.stufeVerschieben(-1);
        else if (taste === 'ArrowRight') app.stufeVerschieben(1);
        else benutzt = false;
        break;
      case 'creator': {
        const r = e.repeat || e.ctrlKey || e.metaKey ? null : (app.creator?.taste(e.key) ?? null);
        benutzt = r !== null;
        this.creatorErgebnis(r);
        break;
      }
      case 'match':
        benutzt = this.tasteImMatch(e, taste);
        break;
      case 'pause':
        benutzt = true;
        if (taste === 'Escape' || taste === 'Enter') app.weiter();
        else benutzt = false;
        break;
      case 'ergebnis':
        benutzt = true;
        if (taste === 'Enter') {
          if (!e.repeat) app.nochmal();
        } else if (taste === 'Escape') app.zumMenue();
        else benutzt = false;
        break;
    }
    if (benutzt) e.preventDefault();
  }
}

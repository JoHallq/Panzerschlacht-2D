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
import { imAufgeklappten, panelTreffer } from '../render/panel';
import { imRaster } from '../render/waffenRaster';
import { waffenListe } from '../sim/vorrat';
import type { Stage } from '../render/stage';
import { TEXTE } from '../i18n/de';
import type { App } from './app';
import type { CreatorAktion } from './creator';
import { LAYOUTS, fokusPanzer } from './matchAnsicht';
import { rasterVon } from './leiste';
import { MENSCH } from './spieler';

const ITEM_TASTEN = TEXTE.itemTasten.map((t) => t.toLowerCase());

/**
 * Tasten im Match: A/D fahren, ←/→ Winkel (mit Umschalt fein), ↑/↓ Kraft, 1–9 und 0 die ersten
 * zehn sichtbaren Waffen der Leiste, Q/E vorige/nächste Waffe, F/J/H/R die Items Schild, Sprung,
 * Reparatur, Radar, Leertaste schießen.
 */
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
  '6',
  '7',
  '8',
  '9',
  '0',
  'q',
  'e',
  ...ITEM_TASTEN,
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
    const ich = app.match.world.tank(MENSCH)!;
    const sp = app.spieler;
    const raster = rasterVon(app, ich);
    const p = panelTreffer(LAYOUTS.panel, raster, sp.leisteOffen, w.x, w.y);
    if (p) {
      if (p.art === 'waffenKnopf' || p.art === 'itemsKnopf') {
        // WAFFEN und ITEMS klappen auf und zu, auch wenn du nicht dran bist (nur ansehen)
        const art = p.art === 'waffenKnopf' ? 'waffen' : 'items';
        sp.leisteOffen = sp.leisteOffen === art ? null : art;
        return;
      }
      if (!app.ichDran()) return;
      if (p.art === 'waffe') {
        const id = waffenListe(ich)[p.index]?.id;
        if (id !== undefined) sp.waffeWaehlen(MENSCH, id);
        sp.leisteOffen = null;
      } else if (p.art === 'item') {
        if ((ich.items[p.index] ?? 0) > 0) sp.itemWaehlen(p.index);
        sp.leisteOffen = null;
      } else if (p.art === 'feuer') {
        sp.feuern = true;
        sp.leisteOffen = null;
      }
      return;
    }
    // ein Klick neben das Aufgeklappte klappt es zu (und zielt nicht gleich)
    if (sp.leisteOffen) {
      const drin = imAufgeklappten(LAYOUTS.panel, raster, sp.leisteOffen, w.x, w.y);
      if (!drin) sp.leisteOffen = null;
      return;
    }
    if (app.ichDran() && imZielkreis(app.spieler.ansicht(ich), w.x, w.y)) {
      if (app.spieler.sprungBereit) {
        app.spieler.sprungZu(w.x, w.y);
        return;
      }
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
      // zuerst einen vorbereiteten Sprung abbrechen, dann Aufgeklapptes schließen
      if (app.spieler.sprungBereit) app.spieler.sprungBereit = false;
      else if (app.spieler.leisteOffen) app.spieler.leisteOffen = null;
      else app.pausieren();
      return true;
    }
    if (!STEUERUNG.includes(taste)) return false;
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
        if (!e.repeat) {
          sp.feuern = true;
          sp.leisteOffen = null;
        }
        break;
      case 'q':
      case 'e':
        sp.waffeVerschieben(app.match.world.tank(id)!, taste === 'q' ? -1 : 1);
        break;
      default: {
        const item = ITEM_TASTEN.indexOf(taste);
        const ich = app.match.world.tank(id)!;
        if (item >= 0) {
          if ((ich.items[item] ?? 0) > 0 && !e.repeat) sp.itemWaehlen(item);
          break;
        }
        // 1 bis 9 und 0: die sichtbaren Kacheln der Leiste von links oben
        const k = rasterVon(app, ich).kacheln.find((kachel) => kachel.taste === taste);
        const platz = k && waffenListe(ich)[k.index];
        if (platz) sp.waffeWaehlen(id, platz.id);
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

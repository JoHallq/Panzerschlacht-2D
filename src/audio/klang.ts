/**
 * Sound und Musik der ganzen Anwendung. Der AudioContext entsteht erst bei der ersten Eingabe
 * (Regel der Browser) und ruht im Hintergrund-Tab. Ohne Web Audio passiert einfach nichts.
 */
import type { App, Bildschirm } from '../ui/app';
import { Aufnahmen, MIT_UNTERBAU, UNTERBAU_LAUT, spieleAufnahme } from './aufnahmen';
import { REZEPTE } from './klaenge';
import {
  ladeLautstaerke,
  speichereLautstaerke,
  verstellt,
  type Lautstaerke,
  type Regler,
} from './lautstaerke';
import { mischpult, type Mischpult } from './mischpult';
import { Musik } from './musik';
import type { Fassung } from './noten';
import { Stimmen } from './stimmen';
import { rauschPuffer, spiele } from './synth';
import { klaengeFuer } from './wuensche';

export function fassungFuer(b: Bildschirm): Fassung {
  return b === 'match' || b === 'pause' || b === 'abbruch' ? 'match' : 'menue';
}

function neuerKontext(): AudioContext | null {
  return typeof AudioContext === 'undefined' ? null : new AudioContext();
}

interface Geraet {
  ctx: AudioContext;
  pult: Mischpult;
  musik: Musik;
  rauschen: AudioBuffer;
}

export class Klang {
  lautstaerke: Lautstaerke = ladeLautstaerke();
  private geraet: Geraet | null = null;
  private verborgen = false;
  private readonly stimmen = new Stimmen();
  private readonly aufnahmen = new Aufnahmen();

  constructor(private readonly erzeuge: () => AudioContext | null = neuerKontext) {}

  /** Auf die erste Eingabe und auf den Tab-Wechsel hören. */
  anmelden(fenster: Window = window, dokument: Document = document): void {
    const wecken = (): void => this.wecken();
    // Finger schalten den Ton erst beim Loslassen frei (pointerup, auf iOS auch touchend und click)
    for (const art of ['pointerdown', 'pointerup', 'touchend', 'click']) {
      fenster.addEventListener(art, wecken, true);
    }
    fenster.addEventListener('keydown', wecken, true);
    dokument.addEventListener('visibilitychange', () => this.sichtbar(!dokument.hidden));
  }

  /** Nach einer Eingabe: AudioContext anlegen oder fortsetzen. */
  wecken(): void {
    try {
      if (!this.geraet) {
        const ctx = this.erzeuge();
        if (!ctx) return;
        const pult = mischpult(ctx, this.lautstaerke);
        const rauschen = rauschPuffer(ctx);
        this.geraet = { ctx, pult, rauschen, musik: new Musik(ctx, pult.musik, rauschen) };
        void this.aufnahmen.lade(ctx);
      }
      // iOS kennt außer „suspended“ noch „interrupted“ (nach Anruf oder Sperre)
      const zustand: string = this.geraet.ctx.state;
      if ((zustand === 'suspended' || zustand === 'interrupted') && !this.verborgen) {
        void this.geraet.ctx.resume();
      }
    } catch {
      // ohne Ton geht es auch
      this.geraet = null;
    }
  }

  sichtbar(ja: boolean): void {
    this.verborgen = !ja;
    const ctx = this.geraet?.ctx;
    if (ctx) void (ja ? ctx.resume() : ctx.suspend());
  }

  /** Einmal je Bild, nach dem Takt der App. */
  takt(app: App): void {
    const g = this.geraet;
    if (!g || g.ctx.state !== 'running') return;
    const l = this.lautstaerke;
    if (!l.stumm && l.musik > 0) g.musik.plane(fassungFuer(app.bildschirm));
    if (l.stumm || l.ton === 0 || app.neuesImMatch.length === 0) return;
    const welt = app.match.world;
    const wuensche = klaengeFuer(app.neuesImMatch, {
      id: app.spieler.lokal,
      team: welt.tank(app.spieler.lokal)?.team ?? 0,
      xVon: (id) => {
        const t = welt.tank(id);
        return t ? app.spieler.ansicht(t).x : 800;
      },
    });
    const jetzt = g.ctx.currentTime;
    this.stimmen.waehle(wuensche, jetzt).forEach((w, i) => {
      // leicht versetzt, damit sich gleichzeitige Klänge nicht aufaddieren
      const wie = { ...w, zeit: jetzt + i * 0.012 };
      const a = this.aufnahmen.hole(w.klang);
      if (a) spieleAufnahme(g.ctx, g.pult.ton, a, wie);
      if (a && !MIT_UNTERBAU.includes(w.klang)) return;
      if (a) wie.laut *= UNTERBAU_LAUT;
      spiele(g.ctx, g.pult.ton, g.rauschen, REZEPTE[w.klang], wie);
    });
  }

  /** Leiser Ton beim Knopfdruck. */
  klick(): void {
    const g = this.geraet;
    if (!g || this.lautstaerke.stumm) return;
    spiele(g.ctx, g.pult.ton, g.rauschen, REZEPTE.klick, { zeit: g.ctx.currentTime });
  }

  private uebernimm(l: Lautstaerke): void {
    this.lautstaerke = l;
    speichereLautstaerke(l);
    this.geraet?.pult.stelle(l);
  }

  verstelle(regler: Regler, richtung: number): void {
    this.uebernimm(verstellt(this.lautstaerke, regler, richtung));
  }

  stummUmschalten(): void {
    this.uebernimm({ ...this.lautstaerke, stumm: !this.lautstaerke.stumm });
  }
}

/** Der eine Klang der Anwendung. */
export const klang = new Klang();

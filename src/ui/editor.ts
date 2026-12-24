/**
 * Der Map-Editor: Gelände malen, als Code teilen, auf 6 Plätzen speichern. Die Werkzeuge stehen in
 * editorMalen.ts, Layout und Zeichnen in render/editor.ts.
 */
import { EditorBild, editorKnoepfe, MAL_AB_Y } from '../render/editor';
import type { Knopf } from '../render/menu';
import { PROFIL_SCHRITT } from '../sim/mapProfil';
import { MAPS, SEED_MAX, mapAusCode, mapCode, profilDerMap, type MapWahl } from '../sim/maps';
import { STANDARD_MAP } from '../sim/terrain';
import {
  ebene,
  glaette,
  maleLinie,
  maleStrecke,
  WERKZEUGE,
  type Punkt,
  type Werkzeug,
} from './editorMalen';
import { ladePlaetze, speicherePlaetze } from './editorSpeicher';
import type { Einstellungen } from './einstellungen';

export type EditorAktion = 'zurueck' | 'uebernehmen' | null;

/** So viele Schritte lassen sich zurücknehmen. */
const VERLAUF_MAX = 50;
/** So lange zeigt ein Knopf seine Rückmeldung (ms). */
const MELDUNG_MS = 1500;

interface Stand {
  profil: number[];
  seed: number;
}

export class Editor {
  profil: number[] = ebene();
  seed = 1 + Math.floor(Math.random() * SEED_MAX);
  werkzeug: Werkzeug = 'frei';
  plaetze = ladePlaetze();
  /** Zuletzt geladene Vorlage (Index in MAPS), -1 = keine. */
  vorlage = -1;
  /** Platz, dessen Überschreiben noch bestätigt werden muss. */
  private bestaetigen = -1;
  private verlauf: Stand[] = [];
  /** Während des Ziehens: Druckpunkt, letzter Zeigerpunkt und der Stand davor. */
  private zug: { start: Punkt; zuletzt: Punkt; vorher: number[] } | null = null;
  private meldung: { id: 'kopieren' | 'einfuegen'; bis: number } | null = null;
  private bild: EditorBild | null = null;

  /** Der Code der gezeichneten Map. */
  get code(): string {
    return mapCode({ params: { ...STANDARD_MAP, profil: this.profil }, seed: this.seed });
  }

  get kannZurueck(): boolean {
    return this.verlauf.length > 0;
  }

  /** Vom Game Creator aus: Ist dort eine andere eigene Map eingetragen, wird sie bearbeitet. */
  oeffnen(e: Einstellungen): void {
    this.plaetze = ladePlaetze();
    this.bestaetigen = -1;
    if (e.mapArt !== 'code') return;
    const wahl = mapAusCode(e.mapCode);
    if (wahl?.params.profil && mapCode(wahl) !== this.code) this.uebernehme(wahl);
  }

  knoepfe(): Knopf[] {
    const meldet = this.meldung && this.meldung.bis > performance.now() ? this.meldung.id : null;
    return editorKnoepfe({
      plaetze: this.plaetze,
      bestaetigen: this.bestaetigen,
      kopiert: meldet === 'kopieren',
      ungueltig: meldet === 'einfuegen',
    });
  }

  klick(id: string): EditorAktion {
    if (!this.knoepfe().some((k) => k.id === id)) return null;
    const [was, wert] = id.split(':');
    const platz = Number(wert);
    const bestaetigt = this.bestaetigen;
    this.bestaetigen = -1;
    if (id === 'zurueck' || id === 'uebernehmen') return id;
    if (was === 'werkzeug') this.werkzeug = WERKZEUGE.find((w) => w === wert) ?? this.werkzeug;
    else if (id === 'rueckgaengig') this.rueckgaengig();
    else if (id === 'leeren') this.aendere(() => (this.profil = ebene()));
    else if (was === 'vorlage') this.ladeVorlage(wert === '+' ? 1 : -1);
    else if (id === 'kopieren') this.kopiere();
    else if (id === 'einfuegen') void this.ausZwischenablage();
    else if (was === 'platz') {
      // leer: speichern; voll: laden (mit RÜCKGÄNGIG zurück zur eigenen Zeichnung)
      const code = this.plaetze[platz];
      if (code) this.einfuegen(code);
      else this.speichere(platz);
    } else if (was === 'ueberschreiben') {
      // erst der zweite Klick überschreibt
      if (bestaetigt === platz) this.speichere(platz);
      else this.bestaetigen = platz;
    }
    return null;
  }

  /** Einen Map-Code laden (Strg+V, Knopf, gespeicherter Platz). */
  einfuegen(text: string): void {
    const wahl = mapAusCode(text.replace(/\s/g, ''));
    if (wahl) this.uebernehme(wahl);
    else this.melde('einfuegen');
  }

  rueckgaengig(): void {
    if (this.zug) return;
    const stand = this.verlauf.pop();
    if (!stand) return;
    this.profil = stand.profil;
    this.seed = stand.seed;
  }

  /** Beginnt zu malen; false, wenn hier nicht gemalt wird oder schon gemalt wird. */
  zeigerUnten(w: Punkt): boolean {
    this.bestaetigen = -1;
    if (w.y < MAL_AB_Y || this.zug) return false;
    this.merke();
    this.zug = { start: w, zuletzt: w, vorher: this.profil.slice() };
    this.male(w);
    return true;
  }

  zeigerBewegt(w: Punkt): void {
    if (this.zug) this.male(w);
  }

  zeigerOben(): void {
    if (!this.zug) return;
    // ein Klick ohne Wirkung ist kein Schritt im Verlauf
    if (this.zug.vorher.join() === this.profil.join()) this.verlauf.pop();
    this.zug = null;
  }

  zeichne(c: CanvasRenderingContext2D, hover: string | null): void {
    this.bild ??= new EditorBild();
    this.bild.zeichne(
      c,
      {
        profil: this.profil,
        werkzeug: this.werkzeug,
        plaetze: this.plaetze,
        vorlage: this.vorlage,
        kannZurueck: this.kannZurueck,
      },
      this.knoepfe(),
      hover,
    );
  }

  private male(w: Punkt): void {
    const zug = this.zug!;
    if (this.werkzeug === 'frei') {
      maleStrecke(this.profil, zug.zuletzt, w);
    } else if (this.werkzeug === 'linie') {
      // Vorschau: immer vom Stand vor dem Drücken aus
      this.profil = zug.vorher.slice();
      maleLinie(this.profil, zug.start, w);
    } else {
      // in Schritten entlang des Wegs, damit nichts übersprungen wird
      const n = Math.max(1, Math.ceil(Math.abs(w.x - zug.zuletzt.x) / PROFIL_SCHRITT));
      for (let i = 1; i <= n; i++) {
        glaette(this.profil, zug.zuletzt.x + ((w.x - zug.zuletzt.x) * i) / n);
      }
    }
    zug.zuletzt = w;
  }

  private merke(): void {
    this.verlauf.push({ profil: this.profil.slice(), seed: this.seed });
    if (this.verlauf.length > VERLAUF_MAX) this.verlauf.shift();
  }

  private aendere(tu: () => void): void {
    if (this.zug) return;
    this.merke();
    tu();
  }

  private uebernehme(w: MapWahl): void {
    this.aendere(() => {
      this.seed = w.seed;
      this.profil = profilDerMap(w);
    });
  }

  private ladeVorlage(dir: number): void {
    const n = MAPS.length;
    if (this.vorlage < 0) this.vorlage = dir > 0 ? 0 : n - 1;
    else this.vorlage = (this.vorlage + dir + n) % n;
    this.aendere(() => {
      this.profil = profilDerMap({ params: MAPS[this.vorlage]!.params, seed: this.seed });
    });
  }

  private speichere(platz: number): void {
    // frisch laden: ein zweiter Tab soll keine anderen Plätze verlieren
    const plaetze = ladePlaetze();
    plaetze[platz] = this.code;
    speicherePlaetze(plaetze);
    this.plaetze = plaetze;
  }

  private melde(id: 'kopieren' | 'einfuegen'): void {
    this.meldung = { id, bis: performance.now() + MELDUNG_MS };
  }

  private kopiere(): void {
    navigator.clipboard
      ?.writeText(this.code)
      .then(() => this.melde('kopieren'))
      .catch(() => {});
  }

  private async ausZwischenablage(): Promise<void> {
    try {
      this.einfuegen(await navigator.clipboard.readText());
    } catch {
      // ohne Erlaubnis bleibt Strg+V
    }
  }
}

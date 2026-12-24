/**
 * Bildschirm „Forschung“ (4.3): hält das Profil, setzt Klicks und Tasten in Käufe und Ausschlüsse
 * um und speichert sofort. Layout und Zeichnen: render/forschung.ts.
 */
import { FORSCHUNG_TEXTE as T } from '../i18n/forschung';
import { ABZUG_JE_WAFFE, ABZUG_MAX } from '../app/fortschritt';
import { aktuellesProfil, sichereProfil } from '../profil/aktuell';
import {
  MAX_RAUS,
  anzahlRaus,
  ausgeschlossenGehabt,
  begrenzeRaus,
  eigenerPool,
  familienXp,
  istFrei,
  istRaus,
  kaufStatus,
  kaufe,
  naechsteStufe,
  preis,
  schalteAusschluss,
  schalteFrei,
  waffenFamilien,
  xpSchwelle,
  type WaffenFamilie,
} from '../profil/forschung';
import type { Profil } from '../profil/profil';
import {
  FAMILIEN_PRO_SEITE,
  forschungKnoepfe,
  zeichneForschung,
  type FamilieAnsicht,
  type ForschungAnsicht,
} from '../render/forschung';
import type { Knopf } from '../render/menu';
import { WEAPONS } from '../sim/weapons';

export type ForschungAktion = 'zurueck' | null;

/** Längster Suchtext. */
const SUCHE_MAX = 24;

export class ForschungScreen {
  seite = 0;
  /** Klick auf eine freie Waffe blendet sie aus oder ein. */
  ausschliessen = false;
  /** Waffe, für die gerade die Kauf-Rückfrage offen ist. */
  frage: number | null = null;
  meldung = '';
  /** Suchtext: zeigt nur Familien, deren Name oder eine Stufe ihn enthält. */
  suche = '';

  constructor(private readonly profil: Profil = aktuellesProfil()) {
    // alte oder importierte Stände: was schon erreicht ist, gilt gleich
    const neu = schalteFrei(profil).length > 0;
    if (begrenzeRaus(profil) || neu) sichereProfil();
  }

  /** Die Familien, die zur Suche passen (ohne Suchtext alle). */
  private gefunden(): readonly WaffenFamilie[] {
    const text = this.suche.trim().toLowerCase();
    if (!text) return waffenFamilien();
    return waffenFamilien().filter((f) =>
      [f.name, ...f.ids.map((id) => WEAPONS[id]!.name)].some((n) => n.toLowerCase().includes(text)),
    );
  }

  private sucheSetzen(text: string): void {
    this.suche = text.replace(/\s+/g, ' ').trimStart().slice(0, SUCHE_MAX);
    this.seite = 0;
    this.meldung = '';
  }

  /** Text aus der Zwischenablage (Strg+V) an die Suche anhängen. */
  einfuegen(text: string): void {
    if (this.frage === null) this.sucheSetzen(this.suche + text);
  }

  private seiten(): number {
    return Math.max(1, Math.ceil(this.gefunden().length / FAMILIEN_PRO_SEITE));
  }

  private familie(f: WaffenFamilie): FamilieAnsicht {
    const p = this.profil;
    const xp = familienXp(p, f);
    const naechste = naechsteStufe(p, f);
    return {
      name: f.name,
      xp,
      raus: istRaus(p, f),
      kacheln: f.ids.map((id) => {
        const w = WEAPONS[id]!;
        const frei = istFrei(p, id);
        return {
          id,
          name: w.name,
          stufe: w.stufe,
          zustand: frei
            ? p.ausgeschlossen.includes(id)
              ? 'aus'
              : 'frei'
            : id === naechste
              ? 'naechste'
              : 'gesperrt',
          kaufbar: kaufStatus(p, id) === 'ok',
          xp,
          ziel: w.stufe > 1 ? xpSchwelle(f, w.stufe) : 0,
          preis: w.stufe > 1 ? preis(w.stufe) : 0,
        };
      }),
    };
  }

  ansicht(): ForschungAnsicht {
    const p = this.profil;
    const alle = this.gefunden();
    const start = this.seite * FAMILIEN_PRO_SEITE;
    const w = this.frage === null ? null : WEAPONS[this.frage]!;
    return {
      familien: alle.slice(start, start + FAMILIEN_PRO_SEITE).map((f) => this.familie(f)),
      seite: this.seite,
      seiten: this.seiten(),
      ausschliessen: this.ausschliessen,
      poolGroesse: eigenerPool(p).length,
      abzugProzent: Math.min(ABZUG_MAX, ABZUG_JE_WAFFE * ausgeschlossenGehabt(p).length),
      raus: anzahlRaus(p),
      rausMax: MAX_RAUS,
      suche: this.suche,
      meldung: this.meldung,
      frage: w ? { name: w.name, preis: preis(w.stufe) } : null,
    };
  }

  knoepfe(): Knopf[] {
    return forschungKnoepfe(this.ansicht());
  }

  private umschalten(id: number): void {
    if (schalteAusschluss(this.profil, id)) sichereProfil();
    else this.meldung = T.hoechstensRaus(MAX_RAUS);
  }

  private waffeGeklickt(id: number): void {
    const p = this.profil;
    if (istFrei(p, id)) {
      if (this.ausschliessen) this.umschalten(id);
      return;
    }
    const s = kaufStatus(p, id);
    if (s === 'ok') this.frage = id;
    else this.meldung = s === 'muenzen' ? T.zuTeuer : T.reihenfolge;
  }

  klick(id: string): void {
    this.meldung = '';
    // „suche“ selbst tut nichts: am PC tippt man los, am Touch-Gerät öffnet eingabe.ts die Tastatur
    if (id === 'sucheLeeren') this.sucheSetzen('');
    else if (id === 'modus') this.ausschliessen = !this.ausschliessen;
    else if (id.startsWith('seite:')) this.blaettern(Number(id.slice(6)));
    else if (id.startsWith('waffe:')) this.waffeGeklickt(Number(id.slice(6)));
    else if (id === 'kaufJa' && this.frage !== null) {
      if (kaufe(this.profil, this.frage)) {
        sichereProfil();
        this.meldung = '';
      }
      this.frage = null;
    } else if (id === 'kaufNein') this.frage = null;
  }

  /** Rechtsklick auf eine Stufe: freie Waffe aus- oder wieder einblenden. */
  rechtsklick(id: string): void {
    this.meldung = '';
    if (this.frage !== null || !id.startsWith('waffe:')) return;
    const waffe = Number(id.slice(6));
    if (istFrei(this.profil, waffe)) this.umschalten(waffe);
  }

  private blaettern(d: number): void {
    this.seite = Math.max(0, Math.min(this.seiten() - 1, this.seite + d));
  }

  taste(key: string): ForschungAktion {
    if (this.frage !== null) {
      if (key === 'Enter') this.klick('kaufJa');
      else if (key === 'Escape') this.frage = null;
      return null;
    }
    if (key === 'Escape') {
      if (!this.suche) return 'zurueck';
      this.sucheSetzen('');
    } else if (key === 'Backspace') this.sucheSetzen(this.suche.slice(0, -1));
    else if (key === 'ArrowLeft' || key === 'PageUp') this.blaettern(-1);
    else if (key === 'ArrowRight' || key === 'PageDown') this.blaettern(1);
    else if (key.length === 1) this.sucheSetzen(this.suche + key);
    return null;
  }

  zeichne(c: CanvasRenderingContext2D, hover: string | null): void {
    zeichneForschung(c, this.ansicht(), hover);
  }
}

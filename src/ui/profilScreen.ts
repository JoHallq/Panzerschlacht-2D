/**
 * Profil-Bildschirm (4.1): zeigt Name, Level, XP und Münzen und tauscht das Profil als Code aus.
 * Der Import ersetzt das Profil erst nach Bestätigung und nur bei gültigem Code.
 */
import { PROFIL_TEXTE as T } from '../i18n/profil';
import { codeZuProfil, profilZuCode } from '../profil/code';
import { aktuellesProfil, setzeProfil } from '../profil/aktuell';
import { levelAnteil, levelVon, prestigePunkte, xpBisNaechstes } from '../profil/level';
import type { Profil } from '../profil/profil';
import { speichereName } from '../net/name';
import type { Knopf } from '../render/menu';
import type { ProfilKopf } from '../render/profilAnzeige';
import { profilKnoepfe, zeichneProfil, type ProfilStufe } from '../render/profilBild';

/** Level, Leiste und Münzen für die Home-Anzeige. */
export function profilKopf(): ProfilKopf {
  const p = aktuellesProfil();
  return { level: levelVon(p.xp), anteil: levelAnteil(p.xp), muenzen: p.muenzen };
}

export type ProfilAktion = 'zurueck' | null;

export class ProfilScreen {
  stufe: ProfilStufe = 'start';
  meldung: string | null = null;
  fehler = false;
  /** Stufe „code“: der Code zum Markieren. */
  code = '';
  /** Stufe „bestaetigen“: das Profil aus dem Code. */
  neu: Profil | null = null;

  knoepfe(): Knopf[] {
    return profilKnoepfe(this.stufe);
  }

  klick(id: string): ProfilAktion {
    if (!this.knoepfe().some((k) => k.id === id)) return null;
    if (id === 'zurueck') return this.zurueck();
    if (id === 'nein') this.abbrechen();
    else if (id === 'ja') this.ersetzen();
    else if (id === 'kopieren') void this.kopieren();
    else if (id === 'einfuegen') void this.ausZwischenablage();
    return null;
  }

  taste(key: string): ProfilAktion {
    if (key === 'Escape') return this.stufe === 'start' ? 'zurueck' : this.zurueck();
    if (key === 'Enter' && this.stufe === 'bestaetigen') this.ersetzen();
    return null;
  }

  private zurueck(): ProfilAktion {
    if (this.stufe === 'start') return 'zurueck';
    this.abbrechen();
    return null;
  }

  private abbrechen(): void {
    this.stufe = 'start';
    this.neu = null;
    this.meldung = null;
  }

  private meld(text: string, fehler = false): void {
    this.meldung = text;
    this.fehler = fehler;
  }

  /** Code in die Zwischenablage; geht das nicht, wird er zum Abschreiben angezeigt. */
  async kopieren(): Promise<void> {
    this.code = profilZuCode(aktuellesProfil());
    try {
      await navigator.clipboard.writeText(this.code);
      this.meld(T.kopiert);
    } catch {
      this.stufe = 'code';
      this.meld(T.codeZeigen);
    }
  }

  /** Code aus der Zwischenablage lesen; ohne Erlaubnis fragt ein Eingabefenster nach. */
  async ausZwischenablage(): Promise<void> {
    let text: string | null;
    try {
      text = await navigator.clipboard.readText();
    } catch {
      text = window.prompt(T.promptText);
    }
    if (text !== null && text.trim()) this.einfuegen(text);
  }

  /** Code geprüft übernehmen: gültig → Rückfrage, sonst Fehlermeldung ohne Änderung. */
  einfuegen(text: string): void {
    if (this.stufe === 'code') return;
    const p = codeZuProfil(text);
    if (!p) {
      this.meld(T.ungueltig, true);
      return;
    }
    this.neu = p;
    this.stufe = 'bestaetigen';
    this.meldung = null;
  }

  private ersetzen(): void {
    if (this.stufe !== 'bestaetigen' || !this.neu) return;
    setzeProfil(this.neu);
    speichereName(this.neu.name);
    this.neu = null;
    this.stufe = 'start';
    this.meld(T.eingefuegt);
  }

  zeichne(c: CanvasRenderingContext2D, hover: string | null): void {
    const p = aktuellesProfil();
    const n = this.neu;
    zeichneProfil(
      c,
      {
        stufe: this.stufe,
        name: p.name,
        level: levelVon(p.xp),
        xp: p.xp,
        anteil: levelAnteil(p.xp),
        bisNaechstes: xpBisNaechstes(p.xp),
        muenzen: p.muenzen,
        prestige: prestigePunkte(p),
        meldung: this.meldung,
        fehler: this.fehler,
        text:
          this.stufe === 'code'
            ? this.code
            : n
              ? T.ersetzenZu(n.name, levelVon(n.xp), n.muenzen)
              : '',
      },
      hover,
    );
  }
}

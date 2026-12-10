/**
 * Das Online-Menü: hält Stufe und eingegebenen Code, setzt Klicks und Tasten um. Die Verbindung
 * selbst macht die App über die NetzFabrik (siehe net/fabrik.ts).
 */
import { ONLINE_TEXTE } from '../i18n/online';
import { CODE_LAENGE, bereinigeCode } from '../net/code';
import { bereinigeName, bereinigeNameTippen, gespeicherterName, speichereName } from '../net/name';
import type { Knopf } from '../render/menu';
import { onlineLayout, zeichneOnline, type OnlineStufe } from '../render/onlineMenue';

/** Was das Menü von der App will. */
export type OnlineAktion = 'hosten' | 'beitreten' | 'zurueck' | null;

export class OnlineMenue {
  stufe: OnlineStufe = 'wahl';
  code = '';
  /** Eigener Name (wird im localStorage gemerkt und geht beim Eröffnen/Beitreten ins hallo). */
  name = gespeicherterName();
  meldung: string | null = null;
  fehler = false;
  /** Es läuft gerade ein Verbindungsversuch. */
  beschaeftigt = false;

  knoepfe(): Knopf[] {
    return onlineLayout(this.stufe).knoepfe;
  }

  /** Der Name, wie er ins hallo geht (nie leer). */
  meinName(): string {
    return bereinigeName(this.name) || gespeicherterName();
  }

  private beitretenAktiv(): boolean {
    return this.code.length === CODE_LAENGE && !this.beschaeftigt;
  }

  /** Verbindungsversuch beginnt (true) oder ist vorbei (false, mit Fehlertext). */
  verbinde(an: boolean, fehler?: string): void {
    this.beschaeftigt = an;
    this.meldung = an ? ONLINE_TEXTE.verbinde : (fehler ?? null);
    this.fehler = !an && !!fehler;
  }

  klick(id: string): OnlineAktion {
    if (!this.knoepfe().some((k) => k.id === id) || this.beschaeftigt) return null;
    if (id === 'zurueck') return this.zurueck();
    if (id === 'name') {
      this.stufe = 'name';
      this.meldung = null;
      return null;
    }
    if (this.stufe === 'name') return this.nameKlick(id);
    if (id === 'eroeffnen') return 'hosten';
    if (id === 'beitreten') {
      this.stufe = 'code';
      this.meldung = null;
      return null;
    }
    if (id === 'loeschen') this.code = this.code.slice(0, -1);
    else if (id === 'los') return this.beitretenAktiv() ? 'beitreten' : this.zuKurz();
    else if (id.startsWith('z:')) this.einfuegen(id.slice(2));
    return null;
  }

  private nameKlick(id: string): null {
    if (id === 'loeschen') this.nameSetzen(this.name.slice(0, -1));
    else if (id === 'los') this.stufe = 'wahl';
    else if (id.startsWith('z:')) this.einfuegen(id.slice(2));
    return null;
  }

  private nameSetzen(text: string): void {
    this.name = bereinigeNameTippen(text);
    speichereName(this.name);
  }

  private zuKurz(): null {
    this.meldung = ONLINE_TEXTE.fehler.codeKurz;
    this.fehler = true;
    return null;
  }

  private zurueck(): OnlineAktion {
    if (this.stufe !== 'wahl') {
      this.stufe = 'wahl';
      this.meldung = null;
      return null;
    }
    return 'zurueck';
  }

  taste(key: string): OnlineAktion {
    if (this.beschaeftigt) return null;
    if (key === 'Escape') return this.zurueck();
    // Namens-Stufe und Startbild: Tippen ändert den Namen (Enter schließt die Namens-Stufe)
    if (this.stufe !== 'code') {
      if (key === 'Backspace') this.nameSetzen(this.name.slice(0, -1));
      else if (key === 'Enter') this.stufe = 'wahl';
      else if (key.length === 1) this.einfuegen(key);
      return null;
    }
    if (key === 'Backspace') this.code = this.code.slice(0, -1);
    else if (key === 'Enter') return this.klick('los');
    else if (key.length === 1) this.einfuegen(key);
    return null;
  }

  /** Text (Tippen oder Einfügen mit Strg+V) an den Code oder (sonst) an den Namen anhängen. */
  einfuegen(text: string): void {
    if (this.stufe !== 'code') {
      this.nameSetzen(this.name + text);
      return;
    }
    this.code = (this.code + bereinigeCode(text)).slice(0, CODE_LAENGE);
    this.meldung = null;
  }

  zeichne(c: CanvasRenderingContext2D, hover: string | null): void {
    zeichneOnline(
      c,
      onlineLayout(this.stufe),
      {
        stufe: this.stufe,
        code: this.code,
        name: this.name,
        meldung: this.meldung,
        fehler: this.fehler,
        beitretenAktiv: this.beitretenAktiv(),
      },
      hover,
    );
  }
}

/**
 * Bildschirmtastatur ohne sichtbares Feld: ein verstecktes <input> holt sie hervor. Was darin
 * passiert, geht als Text oder Rücktaste an die vorhandenen Wege (einfuegen/taste) der Bildschirme.
 * Gearbeitet wird mit input-Ereignissen, weil Android bei keydown oft nur „Unidentified“ meldet.
 */
import { CHAT_FELD } from '../render/chat';
import { creatorLayout } from '../render/creator';
import { FORSCHUNG_KNOEPFE } from '../render/forschung';
import { onlineLayout } from '../render/onlineMenue';
import type { Feld } from '../render/panelLayout';
import type { Stage } from '../render/stage';
import type { App } from './app';
import { tasteImMenue } from './eingabeBildschirme';

/** Füllzeichen, damit auch ein leeres Feld eine Rücktaste melden kann. */
export const FUELLUNG = '________';

/** Was sich zwischen zwei Ständen des Feldes geändert hat: Rücktasten, dann neuer Text. */
export function aenderung(alt: string, neu: string): { zurueck: number; text: string } {
  let i = 0;
  while (i < alt.length && i < neu.length && alt[i] === neu[i]) i++;
  // nicht mitten in einem Emoji trennen; eine Rücktaste löscht ein ganzes Zeichen
  if (i > 0 && /[\ud800-\udbff]/.test(alt[i - 1]!)) i--;
  return { zurueck: Array.from(alt.slice(i)).length, text: neu.slice(i) };
}

/** Das Textfeld des aktuellen Bildschirms (Welteinheiten), oder null. */
export function textfeld(app: App): Feld | null {
  switch (app.bildschirm) {
    case 'online': {
      if (!app.onlineMenue || app.onlineMenue.beschaeftigt) return null;
      const l = onlineLayout(app.onlineMenue.stufe);
      return l.codeFeld ?? l.nameFeld;
    }
    case 'forschung':
      return app.forschung && app.forschung.frage === null ? FORSCHUNG_KNOEPFE.suche.feld : null;
    case 'creator': {
      const e = app.creator?.e;
      if (e?.mapArt !== 'code') return null;
      return creatorLayout(e).zeilen.find((z) => z.feld === 'mapcode')?.wertFeld ?? null;
    }
    case 'match':
      return app.chat?.offen ? CHAT_FELD : null;
    case 'lobby': {
      const q = app.lobby?.quelle;
      if (!q?.istHost || q.zustand?.einstellungen.mapArt !== 'code') return null;
      return app.lobby?.layout()?.zeilen.find((z) => z.feld === 'mapcode')?.wertFeld ?? null;
    }
    default:
      return null;
  }
}

/** Eine Taste an den Bildschirm geben wie von der echten Tastatur. */
function sendeTaste(app: App, taste: string): void {
  const e = { key: taste, repeat: false, ctrlKey: false, metaKey: false, altKey: false };
  tasteImMenue(app, e as KeyboardEvent, taste);
}

function sendeText(app: App, text: string): void {
  if (app.bildschirm === 'match') app.chat?.einfuegen(text);
  else if (app.bildschirm === 'creator') app.creator?.einfuegen(text);
  else if (app.bildschirm === 'forschung') app.forschung?.einfuegen(text);
  else if (app.bildschirm === 'online') app.onlineMenue?.einfuegen(text);
  else if (app.bildschirm === 'lobby') app.lobby?.einfuegen(text);
}

export class Tastatur {
  readonly feld: HTMLInputElement;
  private stand = FUELLUNG;
  private verschoben = 0;

  constructor(
    private readonly app: App,
    private readonly stage: Stage,
  ) {
    const f = document.createElement('input');
    f.id = 'tastatur';
    f.type = 'text';
    f.autocomplete = 'off';
    f.setAttribute('autocorrect', 'off');
    f.setAttribute('autocapitalize', 'characters');
    f.setAttribute('enterkeyhint', 'done');
    f.spellcheck = false;
    f.tabIndex = -1;
    f.setAttribute('aria-label', 'Texteingabe');
    f.addEventListener('input', (e) => this.eingegeben(e as InputEvent));
    f.addEventListener('compositionend', () => this.auffuellen());
    f.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter') return;
      e.preventDefault();
      // nur im Online-Menü und im Chat bestätigt Enter; anderswo soll es kein Match starten
      if (['online', 'match'].includes(this.app.bildschirm)) sendeTaste(this.app, 'Enter');
      this.verstecken();
    });
    document.body.appendChild(f);
    this.feld = f;
  }

  get offen(): boolean {
    return document.activeElement === this.feld;
  }

  /** Nur direkt in einer Geste aufrufen, sonst öffnet iOS die Tastatur nicht. */
  zeigen(): void {
    const chat = this.app.bildschirm === 'match';
    this.feld.setAttribute('autocapitalize', chat ? 'sentences' : 'characters');
    this.feld.setAttribute('enterkeyhint', chat ? 'send' : 'done');
    this.zuruecksetzen();
    this.feld.focus({ preventScroll: true });
    this.zuruecksetzen();
  }

  verstecken(): void {
    if (this.offen) this.feld.blur();
  }

  /** Je Bild: Tastatur schließen, wenn es kein Textfeld mehr gibt, und das Spiel hochschieben. */
  takt(): void {
    const f = this.offen ? textfeld(this.app) : null;
    if (this.offen && !f) this.verstecken();
    const vv = window.visualViewport;
    let versatz = 0;
    if (f && vv) {
      const unten = this.stage.offsetY + (f.y + f.h) * this.stage.scale + 16;
      versatz = Math.max(0, Math.round(unten - vv.offsetTop - vv.height));
    }
    if (versatz === this.verschoben) return;
    this.verschoben = versatz;
    this.stage.canvas.style.transform = versatz ? `translateY(${-versatz}px)` : '';
  }

  private zuruecksetzen(): void {
    this.stand = FUELLUNG;
    this.feld.value = FUELLUNG;
    this.feld.setSelectionRange(FUELLUNG.length, FUELLUNG.length);
  }

  /** Die Füllung nachlegen, wenn sie aufgebraucht ist oder das Feld zu lang wird. */
  private auffuellen(): void {
    if (this.stand.length < 2 || this.stand.length > 64) this.zuruecksetzen();
  }

  private eingegeben(e: InputEvent): void {
    const neu = this.feld.value;
    const { zurueck, text } = aenderung(this.stand, neu);
    this.stand = neu;
    for (let i = 0; i < zurueck; i++) sendeTaste(this.app, 'Backspace');
    if (text) sendeText(this.app, text);
    if (!e.isComposing) this.auffuellen();
  }
}

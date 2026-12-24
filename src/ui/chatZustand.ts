/**
 * Zustand des Chats im Match: das Eingabefeld (offen oder zu, mit dem angefangenen Text), der
 * Verlauf und die Nachrichten, die gerade als Sprechblase zu sehen sind. Die Verbindung steckt hinter
 * dem ChatKanal; offline gibt es keinen.
 */
import { chatText, chatTextTippen, type ChatKanal } from '../net/chat';

/** So lange ist eine Nachricht zu sehen (Millisekunden), längere Texte entsprechend länger. */
export const BLASE_MS = 3000;
export const BLASE_JE_ZEICHEN_MS = 60;
/** Die letzten Millisekunden blendet sie aus. */
export const BLASE_AUS_MS = 500;
/** So viele Nachrichten zeigt der Verlauf über dem Eingabefeld. */
export const VERLAUF_MAX = 6;

export interface Nachricht {
  tankId: number;
  text: string;
}

export class ChatZustand {
  offen = false;
  /** Der angefangene Text im Eingabefeld. */
  entwurf = '';
  private blasen: (Nachricht & { bis: number })[] = [];
  private letzte: Nachricht[] = [];
  private readonly abmelden: () => void;

  constructor(
    private readonly kanal: ChatKanal,
    /** Panzer, für den dieser Browser spricht. */
    readonly lokal: number,
    private readonly jetzt: () => number = () => performance.now(),
  ) {
    this.abmelden = kanal.beiChat((tankId, text) => this.zeige(tankId, text));
  }

  oeffnen(): void {
    this.offen = true;
  }
  /** Zu; der angefangene Text bleibt fürs nächste Mal stehen. */
  schliessen(): void {
    this.offen = false;
  }
  umschalten(): void {
    this.offen = !this.offen;
  }
  /** Chat beenden (Match zu Ende). */
  beenden(): void {
    this.abmelden();
    this.offen = false;
    this.entwurf = '';
    this.blasen = [];
    this.letzte = [];
  }

  /** Text ans Ende des Entwurfs (getippt, eingefügt, Bildschirmtastatur). */
  einfuegen(text: string): void {
    if (this.offen) this.entwurf = chatTextTippen(this.entwurf + text);
  }

  /** Eine Taste (KeyboardEvent.key); true, wenn der offene Chat sie benutzt hat. */
  taste(key: string): boolean {
    if (!this.offen) return false;
    if (key === 'Escape') this.schliessen();
    else if (key === 'Enter') this.senden();
    else if (key === 'Backspace') {
      this.entwurf = Array.from(this.entwurf).slice(0, -1).join('');
    } else if (Array.from(key).length === 1) this.einfuegen(key);
    // auch Pfeile und Ähnliches: beim Tippen soll der Panzer nichts tun
    return true;
  }

  /** Den Entwurf schicken und das Feld schließen; ein leerer schließt nur. */
  private senden(): void {
    const text = chatText(this.entwurf);
    if (text) {
      this.kanal.sende(text);
      this.zeige(this.lokal, text);
    }
    this.entwurf = '';
    this.offen = false;
  }

  private zeige(tankId: number, text: string): void {
    // je Panzer nur die neueste Blase
    this.blasen = this.blasen.filter((b) => b.tankId !== tankId);
    const dauer = BLASE_MS + text.length * BLASE_JE_ZEICHEN_MS;
    this.blasen.push({ tankId, text, bis: this.jetzt() + dauer });
    this.letzte = [...this.letzte, { tankId, text }].slice(-VERLAUF_MAX);
  }

  /** Die letzten Nachrichten, die neueste zuletzt. */
  verlauf(): readonly Nachricht[] {
    return this.letzte;
  }

  /** Noch sichtbare Blasen mit Deckkraft (1 voll, am Ende ausgeblendet). */
  sichtbar(): (Nachricht & { alpha: number })[] {
    const t = this.jetzt();
    this.blasen = this.blasen.filter((b) => b.bis > t);
    return this.blasen.map(({ tankId, text, bis }) => ({
      tankId,
      text,
      alpha: Math.min(1, (bis - t) / BLASE_AUS_MS),
    }));
  }
}

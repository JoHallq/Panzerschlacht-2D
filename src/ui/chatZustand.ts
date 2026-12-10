/**
 * Zustand des Schnell-Chats im Match: Liste offen oder zu und die Sprechblasen, die noch sichtbar
 * sind (je ~3 s). Die Verbindung steckt hinter dem ChatKanal; offline gibt es keinen.
 */
import { CHAT_SAETZE } from '../i18n/online';
import type { ChatKanal } from '../net/chat';

/** So lange bleibt eine Blase über dem Panzer (Millisekunden). */
export const BLASE_MS = 3000;
/** Die letzten Millisekunden blendet sie aus. */
export const BLASE_AUS_MS = 500;

export interface Blase {
  tankId: number;
  satz: number;
  bis: number;
}

export class ChatZustand {
  offen = false;
  private blasen: Blase[] = [];
  private readonly abmelden: () => void;

  constructor(
    private readonly kanal: ChatKanal,
    /** Panzer, für den dieser Browser spricht. */
    readonly lokal: number,
    private readonly jetzt: () => number = () => performance.now(),
  ) {
    this.abmelden = kanal.beiChat((tankId, satz) => this.zeige(tankId, satz));
  }

  oeffnen(): void {
    this.offen = true;
  }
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
    this.blasen = [];
  }

  /** Satz Nummer satz wählen: schicken, eigene Blase zeigen, Liste schließen. */
  waehle(satz: number): void {
    if (satz < 0 || satz >= CHAT_SAETZE.length) return;
    this.kanal.sende(satz);
    this.zeige(this.lokal, satz);
    this.offen = false;
  }

  /** Taste 1 bis 8 (als Text) wählt einen Satz, wenn die Liste offen ist. */
  taste(key: string): boolean {
    if (!this.offen) return false;
    if (key === 'Escape') {
      this.offen = false;
      return true;
    }
    if (/^[1-8]$/.test(key)) {
      this.waehle(Number(key) - 1);
      return true;
    }
    return false;
  }

  private zeige(tankId: number, satz: number): void {
    // je Panzer nur die neueste Blase
    this.blasen = this.blasen.filter((b) => b.tankId !== tankId);
    this.blasen.push({ tankId, satz, bis: this.jetzt() + BLASE_MS });
  }

  /** Noch sichtbare Blasen mit Deckkraft (1 voll, am Ende ausgeblendet). */
  sichtbar(): { tankId: number; text: string; alpha: number }[] {
    const t = this.jetzt();
    this.blasen = this.blasen.filter((b) => b.bis > t);
    return this.blasen.map((b) => ({
      tankId: b.tankId,
      text: CHAT_SAETZE[b.satz]!,
      alpha: Math.min(1, (b.bis - t) / BLASE_AUS_MS),
    }));
  }
}

/**
 * Freier Text-Chat im Online-Match. Die Oberfläche kennt nur den ChatKanal; offline gibt es keinen
 * (App.chat ist dann null). Wer schreibt, ergibt sich aus der Verbindung und nicht aus der Nachricht:
 * So kann niemand im Namen eines anderen schreiben.
 */
import type { Transport } from './transport';

/** Längste Nachricht in Zeichen. */
export const CHAT_MAX = 80;

export interface ChatKanal {
  /** Schickt den Text an alle anderen. */
  sende(text: string): void;
  /** Meldet jeden ankommenden Text (den eigenen nicht, den zeigt die Oberfläche selbst). */
  beiChat(f: (tankId: number, text: string) => void): () => void;
}

/** Steuerzeichen, unsichtbare Zeichen und Umkehr der Schreibrichtung. */
const UNERWUENSCHT = /[\p{Cc}\p{Cs}\u200b\u200e\u200f\u202a-\u202e\u2060-\u2069\ufeff]/gu;

/** Für die Eingabe: ohne Steuerzeichen und zu lange Texte; ein Leerzeichen am Ende bleibt. */
export function chatTextTippen(text: string): string {
  // erst zuschneiden, damit riesige Nachrichten nichts kosten
  const sauber = text
    .slice(0, 1000)
    .replace(/\s+/g, ' ')
    .replace(UNERWUENSCHT, '')
    .replace(/^ +/, '');
  return Array.from(sauber).slice(0, CHAT_MAX).join('');
}

/** Fertiger Text zum Schicken und Anzeigen; leer = nichts zu sagen. */
export function chatText(text: unknown): string {
  return typeof text === 'string' ? chatTextTippen(text).trimEnd() : '';
}

/** Chat über das Transport-Interface; panzerVon liefert den Panzer zu einem Absender. */
export function transportChat(
  transport: Transport,
  panzerVon: (peer: string) => number | undefined,
): ChatKanal {
  return {
    sende: (text) => {
      const sauber = chatText(text);
      if (sauber) transport.sende('alle', { art: 'chat', text: sauber });
    },
    beiChat: (f) =>
      transport.beiNachricht((von, n) => {
        if (n.art !== 'chat') return;
        const tankId = panzerVon(von);
        const text = chatText(n.text);
        if (tankId !== undefined && text) f(tankId, text);
      }),
  };
}

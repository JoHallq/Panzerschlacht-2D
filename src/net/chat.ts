/**
 * Schnell-Chat (3.6): feste Sätze, nur der Index geht übers Netz. Die Oberfläche kennt nur den
 * ChatKanal; offline gibt es keinen (App.chat ist dann null).
 */
import { CHAT_SAETZE } from '../i18n/online';
import type { Transport } from './transport';

export interface ChatKanal {
  /** Schickt Satz Nummer satz (0 bis 7) an alle anderen. */
  sende(satz: number): void;
  /** Meldet jeden ankommenden Satz (auch den eigenen nicht, den zeigt die Oberfläche selbst). */
  beiChat(f: (tankId: number, satz: number) => void): () => void;
}

export function gueltigerSatz(satz: unknown): satz is number {
  return (
    typeof satz === 'number' && Number.isInteger(satz) && satz >= 0 && satz < CHAT_SAETZE.length
  );
}

/** Chat über das Transport-Interface; tankId ist der Panzer, für den dieser Browser spricht. */
export function transportChat(transport: Transport, tankId: number): ChatKanal {
  return {
    sende: (satz) => {
      if (gueltigerSatz(satz)) transport.sende('alle', { art: 'chat', tankId, satz });
    },
    beiChat: (f) =>
      transport.beiNachricht((_von, n) => {
        if (n.art === 'chat' && gueltigerSatz(n.satz)) f(n.tankId, n.satz);
      }),
  };
}

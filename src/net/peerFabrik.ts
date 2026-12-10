/**
 * Die echte Fabrik über PeerJS/WebRTC (peer.ts). Übersetzt NetzFehler in die deutschen Meldungen,
 * die das Online-Menü anzeigt. PeerJS wird erst beim ersten Online-Versuch geladen.
 */
import { ONLINE_TEXTE } from '../i18n/online';
import type { NetzFabrik } from './fabrik';
import type { AbbruchGrund } from './protokoll';

/** Form eines NetzFehlers (peer-gemeinsam.ts), ohne PeerJS zu laden. */
interface FehlerLike {
  grund: AbbruchGrund;
  message: string;
  typ?: string;
}

function istNetzFehler(e: unknown): e is FehlerLike {
  return e instanceof Error && e.name === 'NetzFehler';
}

/** Deutsche Meldung für einen Fehler beim Eröffnen (hosten) oder Beitreten. */
export function uebersetzeFehler(e: unknown, beitreten: boolean): Error {
  const f = ONLINE_TEXTE.fehler;
  if (!istNetzFehler(e)) return new Error(f.keinNetz);
  const abgelehnt = f.abgelehnt[e.grund];
  if (abgelehnt) return new Error(abgelehnt);
  if (!beitreten) return new Error(f.keinNetz);
  if (e.typ === 'peer-unavailable' || e.message.includes('Unbekannter Code')) {
    return new Error(f.nichtGefunden);
  }
  if (e.message.includes('Zeitüberschreitung')) return new Error(f.keineAntwort);
  return new Error(f.hostWeg);
}

/** Fabrik für das echte Netz. */
export const peerFabrik: NetzFabrik = {
  async hosten(name) {
    try {
      const peer = await import('./peer');
      return await peer.hosten(name);
    } catch (e) {
      throw uebersetzeFehler(e, false);
    }
  },
  async beitreten(code, name) {
    try {
      const peer = await import('./peer');
      return await peer.beitreten(code, name);
    } catch (e) {
      throw uebersetzeFehler(e, true);
    }
  },
};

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
  // in Klammern der technische Grund, damit sich Probleme an echten Geräten eingrenzen lassen
  const typ = e.typ ?? '';
  if (!beitreten) return new Error(`${f.keinNetz} (${typ || 'unbekannt'})`);
  if (typ === 'peer-unavailable') return new Error(f.nichtGefunden);
  if (typ.startsWith('zeit:')) return new Error(`${f.keineDirekt} (${typ.slice(5)})`);
  if (typ === 'zu') return new Error(f.hostZu);
  if (typ) return new Error(`${f.keinNetz} (${typ})`);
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

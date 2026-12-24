/**
 * Gemeinsames für den PeerJS-Transport (peer.ts, peer-host.ts, peer-gast.ts): Draht-Format,
 * Fehlerklasse, Zeiten, Peer-Erzeugung und die Basisklasse für die Rückrufe.
 *
 * Draht-Format (JSON über eine zuverlässige Datenverbindung):
 *   { t: 'n', von?, an?, n }  Nachricht. Gast → Host: an = Ziel oder 'alle', von fehlt.
 *                             Host → Gast: von = ursprünglicher Absender (setzt immer der Host).
 *   { t: 'peers', liste }     Host → Gäste: alle gerade verbundenen Gäste (Peer-ids).
 */
import { Peer } from 'peerjs';
import { ONLINE_TEXTE } from '../i18n/online';
import { PEER_VORSATZ, zufallsCode } from './code';
import { iceServer } from './turn';
import type { AbbruchGrund, NetzNachricht } from './protokoll';

// Code und Peer-id-Vorsatz stehen in code.ts (eine Quelle); hier nur die alten Namen
export const PEER_PRAEFIX = PEER_VORSATZ;
export const neuerCode = zufallsCode;

export type Draht =
  { t: 'n'; von?: string; an?: string; n: NetzNachricht } | { t: 'peers'; liste: string[] };

/** Zeiten in Millisekunden; Tests setzen kleine Werte. */
export interface Zeiten {
  /** So lange darf der Handschlag (Verbinden bis Hallo) dauern. */
  handschlagMs: number;
  /** So lange versucht ein Gast nach einem Abbruch, sich wieder zu verbinden (3.5: 30 s). */
  wiederMs: number;
  /** Pause zwischen zwei Wiederverbindungsversuchen. */
  pauseMs: number;
}
export const STANDARD_ZEITEN: Zeiten = { handschlagMs: 10_000, wiederMs: 30_000, pauseMs: 1_000 };

function anzeigeText(grund: AbbruchGrund): string {
  const f = ONLINE_TEXTE.fehler;
  return f.abgelehnt[grund] ?? f.hostWeg;
}

/** Verbinden gescheitert; grund sagt, warum (version, voll, laeuft, host-weg ...). */
export class NetzFehler extends Error {
  constructor(
    readonly grund: AbbruchGrund,
    text?: string,
    /** PeerJS-Fehlertyp, falls es einer war (z. B. 'unavailable-id', 'peer-unavailable'). */
    readonly typ?: string,
  ) {
    // die Meldung ist der Text für den Spieler (das Online-Menü zeigt sie an)
    super(text ?? anzeigeText(grund));
    this.name = 'NetzFehler';
  }
}

/** Neuer Peer (mit fester id oder zufälliger); wartet auf „open“, sonst NetzFehler. */
export async function oeffnePeer(id?: string): Promise<Peer> {
  const config: RTCConfiguration = { iceServers: await iceServer() };
  // Test: ?relais in der Adresse erzwingt den Weg über TURN (prüft, ob das Relais antwortet)
  if (typeof location !== 'undefined' && new URLSearchParams(location.search).has('relais'))
    config.iceTransportPolicy = 'relay';
  return new Promise((ok, nein) => {
    const peer = id ? new Peer(id, { config }) : new Peer({ config });
    const fehler = (e: { type?: string }): void => {
      peer.destroy();
      nein(new NetzFehler('host-weg', `PeerJS: ${e.type ?? 'Fehler'}`, e.type));
    };
    peer.once('error', fehler);
    peer.once('open', () => {
      peer.off('error', fehler);
      ok(peer);
    });
  });
}
export const nachSchlaf = (ms: number): Promise<void> => new Promise((ok) => setTimeout(ok, ms));

/** Verwaltet die Rückrufe für Nachrichten und Verbindungen. */
export abstract class Basis {
  private readonly nachrichten = new Set<(von: string, n: NetzNachricht) => void>();
  private readonly verbindungen = new Set<(peer: string, verbunden: boolean) => void>();

  beiNachricht(f: (von: string, n: NetzNachricht) => void): () => void {
    this.nachrichten.add(f);
    return () => this.nachrichten.delete(f);
  }

  beiVerbindung(f: (peer: string, verbunden: boolean) => void): () => void {
    this.verbindungen.add(f);
    return () => this.verbindungen.delete(f);
  }

  protected meldeNachricht(von: string, n: NetzNachricht): void {
    for (const f of [...this.nachrichten]) f(von, n);
  }

  protected meldeVerbindung(peer: string, verbunden: boolean): void {
    for (const f of [...this.verbindungen]) f(peer, verbunden);
  }
}

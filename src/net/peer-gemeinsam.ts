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
import type { AbbruchGrund, NetzNachricht } from './protokoll';

export const CODE_ZEICHEN = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const PEER_PRAEFIX = 'panzerschlacht-2d-';
export const CODE_LAENGE = 5;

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

/** Verbinden gescheitert; grund sagt, warum (version, voll, laeuft, host-weg ...). */
export class NetzFehler extends Error {
  constructor(
    readonly grund: AbbruchGrund,
    text?: string,
    /** PeerJS-Fehlertyp, falls es einer war (z. B. 'unavailable-id', 'peer-unavailable'). */
    readonly typ?: string,
  ) {
    super(text ?? `Verbindung gescheitert: ${grund}`);
    this.name = 'NetzFehler';
  }
}

/** Fünf Zeichen aus CODE_ZEICHEN (32 Zeichen, also ohne Verzerrung per Rest). */
export function neuerCode(): string {
  const zufall = crypto.getRandomValues(new Uint8Array(CODE_LAENGE));
  return Array.from(zufall, (z) => CODE_ZEICHEN[z % CODE_ZEICHEN.length]).join('');
}

/** Neuer Peer (mit fester id oder zufälliger); wartet auf „open“, sonst NetzFehler. */
export function oeffnePeer(id?: string): Promise<Peer> {
  return new Promise((ok, nein) => {
    const config = { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] };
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

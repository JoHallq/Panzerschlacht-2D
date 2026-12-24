/**
 * Gast-Seite des PeerJS-Transports: verbindet sich mit dem Host (Handschlag), bekommt von ihm
 * Nachrichten und die Liste der anderen Gäste und versucht bei Abbruch selbst, wieder zu verbinden.
 *
 * Das hallo des Hosts und beiVerbindung(host, true) kommen nach dem Verbinden einmal kurz
 * verzögert (setTimeout 0), damit die Aufrufer ihre Rückrufe noch anmelden können.
 */
import type { DataConnection, Peer } from 'peerjs';
import { ONLINE_TEXTE } from '../i18n/online';
import {
  Basis,
  type Draht,
  NetzFehler,
  nachSchlaf,
  oeffnePeer,
  type Zeiten,
} from './peer-gemeinsam';
import { NETZ_VERSION, type NetzNachricht } from './protokoll';
import type { Transport } from './transport';

interface Verbunden {
  conn: DataConnection;
  hallo: NetzNachricht;
  /** Was nach dem hallo schon ankam, bis der Transport übernimmt (weiter gesetzt ist). */
  puffer: Draht[];
  weiter?: (d: Draht) => void;
}

/** Verbindet zum Host und tauscht hallo aus; wirft NetzFehler (Grund aus „abgelehnt“ oder host-weg). */
export function handschlag(
  peer: Peer,
  hostId: string,
  name: string,
  ms: number,
): Promise<Verbunden> {
  return new Promise((ok, nein) => {
    const conn = peer.connect(hostId, { reliable: true, serialization: 'json' });
    let fertig = false;
    const puffer: Draht[] = [];
    let verb: Verbunden | undefined;
    const ende = (fehler?: NetzFehler, hallo?: NetzNachricht): void => {
      if (fertig) return;
      fertig = true;
      clearTimeout(frist);
      peer.off('error', beiFehler);
      if (fehler || !hallo) {
        conn.close();
        nein(fehler);
      } else {
        verb = { conn, hallo, puffer };
        ok(verb);
      }
    };
    // Frist abgelaufen: der ICE-Zustand sagt, wie weit die Direktverbindung kam (für die Meldung)
    const frist = setTimeout(() => {
      const pc = (conn as { peerConnection?: RTCPeerConnection }).peerConnection;
      ende(
        new NetzFehler('host-weg', undefined, `zeit:${pc?.iceConnectionState ?? 'kein-angebot'}`),
      );
    }, ms);
    const beiFehler = (e: { type?: string }): void => {
      if (e.type === 'peer-unavailable')
        ende(new NetzFehler('host-weg', ONLINE_TEXTE.fehler.nichtGefunden, 'peer-unavailable'));
    };
    peer.on('error', beiFehler);
    conn.on('open', () => conn.send({ t: 'n', n: { art: 'hallo', version: NETZ_VERSION, name } }));
    conn.on('data', (roh) => {
      const d = roh as Draht;
      if (verb) return void (verb.weiter ? verb.weiter(d) : puffer.push(d));
      if (d.t !== 'n') return;
      if (d.n.art === 'abgelehnt') ende(new NetzFehler(d.n.grund));
      else if (d.n.art === 'hallo') ende(undefined, d.n);
    });
    conn.on('close', () => ende(new NetzFehler('host-weg', undefined, 'zu')));
    conn.on('error', (e: { type?: string }) =>
      ende(new NetzFehler('host-weg', undefined, `verbindung:${e.type ?? 'fehler'}`)),
    );
  });
}

export class GastTransport extends Basis implements Transport {
  private conn: DataConnection;
  private hostOk = true;
  private andere: string[] = [];
  private zu = false;
  private wiederLaeuft = false;
  /** Erst wenn die Aufrufer ihre Rückrufe anmelden konnten, werden Nachrichten verteilt. */
  private bereit = true;
  private readonly puffer: Draht[] = [];

  constructor(
    private peer: Peer,
    readonly host: string,
    private readonly name: string,
    private readonly zeiten: Zeiten,
    erst: Verbunden,
  ) {
    super();
    this.ich = peer.id;
    this.conn = erst.conn;
    this.anschliessen(erst, false);
    this.beobachtePeer(peer);
    setTimeout(() => {
      if (this.zu) return;
      this.meldeNachricht(host, erst.hallo);
      this.meldeVerbindung(host, true);
      this.bereit = true;
      for (const d of this.puffer.splice(0)) this.vonHost(d);
    }, 0);
  }

  readonly ich: string;

  peers(): string[] {
    return this.hostOk ? [this.host, ...this.andere] : [];
  }

  sende(an: string | 'alle', n: NetzNachricht): void {
    if (!this.hostOk || !this.conn.open) return;
    try {
      this.conn.send({ t: 'n', an, n } satisfies Draht);
    } catch {
      // Verbindung bricht gerade weg; das meldet ihr close-Ereignis
    }
  }

  schliessen(): void {
    this.zu = true;
    this.hostOk = false;
    this.peer.destroy();
  }

  private beobachtePeer(peer: Peer): void {
    // Verbindung zum Vermittler weg: neu anmelden (die Datenverbindung zum Host bleibt)
    peer.on('disconnected', () => {
      if (!this.zu && !peer.destroyed) peer.reconnect();
    });
  }

  private anschliessen(erst: Verbunden, bereit: boolean): void {
    const conn = erst.conn;
    this.bereit = bereit;
    erst.weiter = (d) => {
      if (conn !== this.conn) return;
      if (this.bereit) this.vonHost(d);
      else this.puffer.push(d);
    };
    for (const d of erst.puffer.splice(0)) erst.weiter(d);
    conn.on('close', () => {
      if (conn !== this.conn || this.zu || !this.hostOk) return;
      this.hostOk = false;
      this.meldeVerbindung(this.host, false);
      void this.wiederverbinden();
    });
  }

  private vonHost(d: Draht): void {
    if (d.t === 'n') {
      this.meldeNachricht(d.von ?? this.host, d.n);
      return;
    }
    const neu = d.liste.filter((p) => p !== this.ich);
    const alt = this.andere;
    this.andere = neu;
    for (const p of alt) if (!neu.includes(p)) this.meldeVerbindung(p, false);
    for (const p of neu) if (!alt.includes(p)) this.meldeVerbindung(p, true);
  }

  /** Bis zu zeiten.wiederMs lang: Vermittler wieder anmelden, neue Datenverbindung zum Host. */
  private async wiederverbinden(): Promise<void> {
    if (this.wiederLaeuft) return;
    this.wiederLaeuft = true;
    const ende = Date.now() + this.zeiten.wiederMs;
    try {
      while (!this.zu && Date.now() < ende) {
        try {
          if (this.peer.destroyed) {
            this.peer = await oeffnePeer(this.ich);
            this.beobachtePeer(this.peer);
          } else if (this.peer.disconnected) this.peer.reconnect();
          const erg = await handschlag(this.peer, this.host, this.name, this.zeiten.handschlagMs);
          if (this.zu) {
            erg.conn.close();
            return;
          }
          this.conn = erg.conn;
          this.anschliessen(erg, true);
          this.hostOk = true;
          this.meldeNachricht(this.host, erg.hallo);
          this.meldeVerbindung(this.host, true);
          return;
        } catch (e) {
          if (e instanceof NetzFehler && e.grund !== 'host-weg') return; // Host lehnt ab: aufgeben
          await nachSchlaf(this.zeiten.pauseMs);
        }
      }
    } finally {
      this.wiederLaeuft = false;
    }
  }
}

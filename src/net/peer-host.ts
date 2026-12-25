/**
 * Host-Seite des PeerJS-Transports: nimmt Gäste an (Handschlag), reicht Nachrichten weiter und
 * schickt allen Gästen die Liste der verbundenen Gäste.
 *
 * Handschlag: Der Gast schickt „hallo“. Passt die Version nicht oder lehnt der Annahme-Rückruf
 * (this.annahme, z. B. voll oder läuft schon) ab, antwortet der Host mit „abgelehnt“ und trennt. Sonst antwortet er mit seinem „hallo“; erst dann gilt
 * der Gast als verbunden. Das hallo des Gastes wird an beiNachricht weitergegeben (die Lobby
 * braucht den Namen), und zwar vor der Meldung beiVerbindung(gast, true).
 */
import type { DataConnection, Peer } from 'peerjs';
import { Flutbremse } from './flutbremse';
import { Basis, type Draht, type Zeiten } from './peer-gemeinsam';
import { NETZ_VERSION, type AbbruchGrund, type NetzNachricht } from './protokoll';
import type { Annahme, Transport } from './transport';

export class HostTransport extends Basis implements Transport {
  readonly host: string;
  /** Rückruf für die Annahme nach der Versionsprüfung (siehe Transport.annahme). */
  annahme: Annahme | null = null;
  weiterleiten: Transport['weiterleiten'] = null;
  /** Peers, die zu viele Nachrichten geschickt haben: Sie kommen nicht mehr herein. */
  private readonly gesperrt = new Set<string>();
  /** Verbundene Gäste (nach dem Handschlag). */
  private readonly gaeste = new Map<string, DataConnection>();

  constructor(
    private readonly peer: Peer,
    readonly ich: string,
    private readonly name: string,
    private readonly zeiten: Zeiten,
  ) {
    super();
    this.host = ich;
    peer.on('connection', (conn) => this.neueVerbindung(conn));
    // Verbindung zum Vermittler weg: neu anmelden, die Datenverbindungen bleiben bestehen
    peer.on('disconnected', () => {
      if (!peer.destroyed) peer.reconnect();
    });
  }

  peers(): string[] {
    return [...this.gaeste.keys()];
  }

  sende(an: string | 'alle', n: NetzNachricht): void {
    const ziele = an === 'alle' ? [...this.gaeste.keys()] : [an];
    for (const z of ziele)
      if (z !== this.ich) this.schicke(this.gaeste.get(z), { t: 'n', von: this.ich, n });
  }

  schliessen(): void {
    this.gaeste.clear();
    this.peer.destroy();
  }

  private schicke(conn: DataConnection | undefined, d: Draht): void {
    if (!conn?.open) return;
    try {
      conn.send(d);
    } catch {
      // Verbindung bricht gerade weg; das meldet ihr close-Ereignis
    }
  }

  private neueVerbindung(conn: DataConnection): void {
    const id = conn.peer;
    if (this.gesperrt.has(id)) {
      // klar ablehnen, dann versucht er es nicht weiter
      conn.on('open', () => this.lehneAb(conn, 'eingabe'));
      return;
    }
    const bremse = new Flutbremse();
    let angenommen = false;
    const frist = setTimeout(() => {
      if (!angenommen) conn.close();
    }, this.zeiten.handschlagMs);
    conn.on('data', (roh) => {
      if (this.gesperrt.has(id)) return;
      if (!bremse.erlaubt()) {
        this.gesperrt.add(id);
        // für das Match zählt es, als wäre er selbst ausgestiegen: niemand wartet auf ihn
        if (this.gaeste.get(id) === conn)
          this.meldeNachricht(id, { art: 'abbruch', grund: 'eingabe' });
        return conn.close();
      }
      const d = roh as Draht | null;
      if (d?.t !== 'n' || typeof d.n !== 'object' || (d.n as unknown) === null) return;
      if (!angenommen) {
        if (d.n.art === 'hallo') {
          angenommen = this.handschlag(conn, d.n);
          if (angenommen) clearTimeout(frist);
        }
      } else if (this.gaeste.get(id) === conn) {
        this.vonGast(id, d);
      }
    });
    conn.on('close', () => {
      clearTimeout(frist);
      if (this.gaeste.get(id) !== conn) return; // ersetzt oder nie angenommen
      this.gaeste.delete(id);
      this.meldeVerbindung(id, false);
      this.schickePeers();
    });
  }

  private lehneAb(conn: DataConnection, grund: AbbruchGrund): void {
    this.schicke(conn, { t: 'n', von: this.ich, n: { art: 'abgelehnt', grund } });
    // kurz warten, damit die Ablehnung noch ankommt
    setTimeout(() => conn.close(), 500);
  }

  /** Prüft das hallo; true, wenn der Gast angenommen ist. */
  private handschlag(conn: DataConnection, hallo: NetzNachricht): boolean {
    if (hallo.art !== 'hallo') return false;
    const id = conn.peer;
    const grund =
      hallo.version !== NETZ_VERSION
        ? 'version'
        : (this.annahme?.(id, { version: hallo.version, name: hallo.name }) ?? null);
    if (grund) {
      this.lehneAb(conn, grund);
      return false;
    }
    const alt = this.gaeste.get(id);
    this.gaeste.set(id, conn);
    if (alt && alt !== conn) alt.close(); // Wiederkehrer mit neuer Datenverbindung
    this.schicke(conn, {
      t: 'n',
      von: this.ich,
      n: { art: 'hallo', version: NETZ_VERSION, name: this.name },
    });
    this.meldeNachricht(id, hallo);
    if (!alt) this.meldeVerbindung(id, true);
    this.schickePeers();
    return true;
  }

  private vonGast(id: string, d: Draht): void {
    if (d.t !== 'n') return;
    const an = d.an ?? 'alle';
    // erst weiterreichen, dann selbst verwenden: Der Lockstep verlässt sich darauf, dass die anderen
    // Gäste eine Eingabe vor allem bekommen, was der Host daraufhin schickt (z. B. eine Aufgabe)
    const fremd = an === 'alle' ? [...this.gaeste.keys()] : [an];
    const darf = an !== this.ich && (this.weiterleiten?.(id, an, d.n) ?? true);
    for (const z of darf ? fremd : [])
      if (z !== id && z !== this.ich) this.schicke(this.gaeste.get(z), { t: 'n', von: id, n: d.n });
    if (an === this.ich || an === 'alle') this.meldeNachricht(id, d.n);
  }

  private schickePeers(): void {
    const liste = [...this.gaeste.keys()];
    for (const c of this.gaeste.values()) this.schicke(c, { t: 'peers', liste });
  }
}

/**
 * Transport im Multiplayer: Nachrichten zwischen den Browsern. Umsetzungen: PeerJS/WebRTC
 * (peer.ts) und LoopbackHub (unten) für Tests ohne Netz.
 *
 * Stern um den Host (siehe protokoll.ts): Was ein Gast an „alle“ schickt, bekommt der Host und
 * jeder andere Gast; von ist immer der ursprüngliche Absender. Nachrichten eines Absenders kommen
 * in der Reihenfolge an, in der er sie geschickt hat.
 */
import type { AbbruchGrund, NetzNachricht } from './protokoll';

/**
 * Entscheidet beim Host, ob ein Gast mit gültigem hallo (Version stimmt schon) aufgenommen wird:
 * null = ja, sonst der Grund der Ablehnung ('voll', 'laeuft' ...). Wird auch für Wiederkehrer
 * (bekannte Peer-id) gefragt.
 */
export type Annahme = (
  peer: string,
  hallo: { version: string; name: string },
) => AbbruchGrund | null;

export interface Transport {
  /**
   * Nur beim Host: der Handschlag fragt nach der Versionsprüfung diesen Rückruf. Wer ihn setzt
   * (Lobby, später der Online-Match-Code), ersetzt den vorigen; null = jeder darf herein.
   */
  annahme?: Annahme | null;
  /**
   * Nur beim Host: Darf die Nachricht eines Gastes an andere Gäste weiter (an = Ziel oder 'alle')?
   * Der Host selbst bekommt sie in jedem Fall. Fehlt = alles.
   */
  weiterleiten?: ((von: string, an: string, n: NetzNachricht) => boolean) | null;
  /** Eigene Peer-id. */
  readonly ich: string;
  /** Peer-id des Hosts (beim Host gleich ich). */
  readonly host: string;
  /** Alle anderen, die gerade verbunden sind (beim Gast logisch: Host und die anderen Gäste). */
  peers(): string[];
  /** An einen Peer oder an alle anderen. */
  sende(an: string | 'alle', n: NetzNachricht): void;
  /** Meldet jede ankommende Nachricht; gibt eine Abmeldefunktion zurück. */
  beiNachricht(f: (von: string, n: NetzNachricht) => void): () => void;
  /** Meldet, wenn ein Peer dazukommt, wegfällt oder wiederkommt. */
  beiVerbindung(f: (peer: string, verbunden: boolean) => void): () => void;
  schliessen(): void;
}

interface Post {
  von: string;
  an: string;
  n: NetzNachricht;
  faellig: number;
}

/**
 * Netz im Speicher für Tests: Nachrichten liegen in einer Warteschlange, bis takt() die Zeit
 * weiterdreht. verzoegerung(peer) gibt je Nachricht eine Verzögerung in Takten (Standard 1);
 * Reihenfolge je Absender und Empfänger bleibt erhalten. trennen/verbinden simulieren Abbrüche
 * (Nachrichten an Getrennte gehen verloren).
 */
export class LoopbackHub {
  private jetzt = 0;
  private post: Post[] = [];
  private readonly empfaenger = new Map<string, Set<(von: string, n: NetzNachricht) => void>>();
  private readonly waechter = new Map<string, Set<(peer: string, verbunden: boolean) => void>>();
  private readonly getrennt = new Set<string>();
  private hostId = '';
  /** Verzögerung je Nachricht in Takten (kann zufällig sein, muss die Reihenfolge nicht wahren). */
  verzoegerung: (von: string, an: string) => number = () => 1;

  /** Neuer Teilnehmer; der erste ist der Host. */
  teilnehmer(id: string): Transport {
    if (!this.hostId) this.hostId = id;
    this.empfaenger.set(id, new Set());
    this.waechter.set(id, new Set());
    for (const anderer of this.alle()) if (anderer !== id) this.melde(anderer, id, true);
    return {
      ich: id,
      host: this.hostId,
      peers: () => this.alle().filter((p) => p !== id && !this.getrennt.has(p)),
      sende: (an, n) => {
        if (this.getrennt.has(id)) return;
        const ziele = an === 'alle' ? this.alle().filter((p) => p !== id) : [an];
        for (const z of ziele) this.einwerfen(id, z, n);
      },
      beiNachricht: (f) => {
        this.empfaenger.get(id)!.add(f);
        return () => this.empfaenger.get(id)!.delete(f);
      },
      beiVerbindung: (f) => {
        this.waechter.get(id)!.add(f);
        return () => this.waechter.get(id)!.delete(f);
      },
      schliessen: () => {
        this.trennen(id);
      },
    };
  }

  private alle(): string[] {
    return [...this.empfaenger.keys()];
  }

  private einwerfen(von: string, an: string, n: NetzNachricht): void {
    if (this.getrennt.has(an)) return;
    // gleiche Strecke: nie vor einer früheren Nachricht zustellen
    const letzte = this.post.filter((p) => p.von === von && p.an === an).at(-1);
    const faellig = Math.max(
      this.jetzt + Math.max(0, this.verzoegerung(von, an)),
      letzte?.faellig ?? 0,
    );
    this.post.push({ von, an, n: structuredClone(n), faellig });
  }

  /** Dreht die Zeit um einen Takt weiter und stellt alles Fällige zu. */
  takt(): void {
    this.jetzt++;
    this.zustellen();
  }

  /** Stellt alles zu, was bis jetzt fällig ist (auch Nachrichten, die dabei neu entstehen). */
  zustellen(): void {
    for (let runde = 0; runde < 1000; runde++) {
      const faellig = this.post.filter((p) => p.faellig <= this.jetzt);
      if (faellig.length === 0) return;
      this.post = this.post.filter((p) => p.faellig > this.jetzt);
      for (const p of faellig) {
        if (this.getrennt.has(p.an)) continue;
        for (const f of [...(this.empfaenger.get(p.an) ?? [])]) f(p.von, p.n);
      }
    }
  }

  /** Noch nicht zugestellte Nachrichten. */
  unterwegs(): number {
    return this.post.length;
  }

  trennen(id: string): void {
    if (this.getrennt.has(id)) return;
    this.getrennt.add(id);
    this.post = this.post.filter((p) => p.an !== id && p.von !== id);
    for (const p of this.alle()) if (p !== id && !this.getrennt.has(p)) this.melde(p, id, false);
  }

  verbinden(id: string): void {
    if (!this.getrennt.delete(id)) return;
    for (const p of this.alle()) {
      if (p !== id && !this.getrennt.has(p)) {
        this.melde(p, id, true);
        this.melde(id, p, true);
      }
    }
  }

  private melde(an: string, peer: string, verbunden: boolean): void {
    for (const f of [...(this.waechter.get(an) ?? [])]) f(peer, verbunden);
  }
}

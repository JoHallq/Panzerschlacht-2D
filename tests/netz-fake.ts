/**
 * Kleiner Fake für PeerJS im Speicher (nur für Tests): Peers melden sich in einem Verzeichnis an,
 * Datenverbindungen liefern JSON-Kopien in Reihenfolge, ohne echte Netzverbindung.
 */
type Rufer = (...a: never[]) => void;

class Emitter {
  private readonly ruf = new Map<string, Set<Rufer>>();
  on(art: string, f: Rufer): this {
    if (!this.ruf.has(art)) this.ruf.set(art, new Set());
    this.ruf.get(art)!.add(f);
    return this;
  }
  once(art: string, f: Rufer): this {
    const w = ((...a: never[]) => {
      this.off(art, w);
      f(...a);
    }) as Rufer;
    return this.on(art, w);
  }
  off(art: string, f: Rufer): this {
    this.ruf.get(art)?.delete(f);
    return this;
  }
  emit(art: string, ...a: unknown[]): void {
    for (const f of [...(this.ruf.get(art) ?? [])]) (f as (...x: unknown[]) => void)(...a);
  }
}

export const netz = {
  peers: new Map<string, FakePeer>(),
  /** Peers, zu denen und von denen keine Verbindung zustande kommt. */
  gesperrt: new Set<string>(),
  zaehler: 0,
};

export function netzZuruecksetzen(): void {
  netz.peers.clear();
  netz.gesperrt.clear();
  netz.zaehler = 0;
}

export class FakeConn extends Emitter {
  open = false;
  gegen?: FakeConn;
  constructor(
    readonly besitzer: FakePeer,
    /** Peer-id der Gegenseite (wie bei PeerJS). */
    readonly peer: string,
  ) {
    super();
  }
  send(d: unknown): void {
    if (!this.open || !this.gegen) throw new Error('Verbindung nicht offen');
    const kopie = JSON.parse(JSON.stringify(d)) as unknown;
    const g = this.gegen;
    queueMicrotask(() => g.open && g.emit('data', kopie));
  }
  close(): void {
    if (!this.open) return;
    const g = this.gegen;
    this.open = false;
    if (g) g.open = false;
    queueMicrotask(() => {
      this.emit('close');
      g?.emit('close');
    });
  }
}

export class FakePeer extends Emitter {
  readonly id: string;
  destroyed = false;
  disconnected = false;
  readonly conns = new Set<FakeConn>();
  constructor(a?: string | object) {
    super();
    this.id = typeof a === 'string' ? a : `gast-${++netz.zaehler}`;
    setTimeout(() => {
      if (netz.peers.has(this.id)) {
        this.emit('error', { type: 'unavailable-id' });
      } else {
        netz.peers.set(this.id, this);
        this.emit('open', this.id);
      }
    }, 0);
  }
  connect(ziel: string): FakeConn {
    const c = new FakeConn(this, ziel);
    this.conns.add(c);
    setTimeout(() => {
      const z = netz.peers.get(ziel);
      if (!z || z.disconnected || netz.gesperrt.has(ziel) || netz.gesperrt.has(this.id)) {
        this.emit('error', { type: 'peer-unavailable' });
        return;
      }
      const gegen = new FakeConn(z, this.id);
      z.conns.add(gegen);
      c.gegen = gegen;
      gegen.gegen = c;
      c.open = gegen.open = true;
      z.emit('connection', gegen);
      c.emit('open');
      gegen.emit('open');
    }, 0);
    return c;
  }
  reconnect(): void {
    this.disconnected = false;
    netz.peers.set(this.id, this);
  }
  destroy(): void {
    this.destroyed = true;
    this.disconnected = true;
    for (const c of this.conns) c.close();
    if (netz.peers.get(this.id) === this) netz.peers.delete(this.id);
  }
}

/** Kappt alle Datenverbindungen eines Peers und verhindert neue, bis erlaube() kommt. */
export function kappe(id: string): void {
  netz.gesperrt.add(id);
  for (const c of netz.peers.get(id)?.conns ?? []) c.close();
}
export function erlaube(id: string): void {
  netz.gesperrt.delete(id);
}

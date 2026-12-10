/**
 * Lobby-Gast (3.2): hält den Zustand vom Host und schickt Wünsche (`lobbyWunsch`). Den Handschlag
 * (hallo mit Version und Name) macht der Transport.
 */
import { Meldungen, type LobbyQuelle } from './lobbyGemeinsam';
import type { AbbruchGrund, LobbyZustand, Platz, StartDaten } from './protokoll';
import type { Transport } from './transport';

export class LobbyGast implements LobbyQuelle {
  zustand: LobbyZustand | null = null;
  readonly istHost = false;
  /** Das Match hat begonnen (Daten vom Host). */
  startDaten: StartDaten | null = null;
  abgelehnt: AbbruchGrund | null = null;
  hostWeg = false;
  private readonly meldungen = new Meldungen();
  private readonly abmelden: (() => void)[] = [];

  /** `_name` ohne Wirkung (der Name geht im Handschlag des Transports mit); bleibt für app.ts. */
  constructor(
    private readonly transport: Transport,
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    _name?: string,
  ) {
    this.abmelden.push(
      transport.beiNachricht((von, n) => {
        if (von !== transport.host) return;
        if (n.art === 'lobby') this.zustand = n.lobby;
        else if (n.art === 'abgelehnt') this.abgelehnt = n.grund;
        else if (n.art === 'start') {
          this.startDaten = n.start;
          this.meldungen.meldeStart(n.start);
        } else return;
        this.meldungen.melde();
      }),
      transport.beiVerbindung((peer, da) => {
        if (peer === transport.host && !da && !this.startDaten) {
          this.hostWeg = true;
          this.meldungen.melde();
        }
      }),
    );
  }

  get ich(): string {
    return this.transport.ich;
  }
  beiAenderung(f: () => void): () => void {
    return this.meldungen.beiAenderung(f);
  }
  beiStart(f: (s: StartDaten) => void): () => void {
    return this.meldungen.beiStart(f);
  }

  /** Mein Platz in der Lobby (erst da, wenn der Host mich aufgenommen hat). */
  meinPlatz(): Platz | undefined {
    return this.zustand?.plaetze.find((p) => p.peer === this.transport.ich);
  }
  istBereit(): boolean {
    return this.zustand?.bereit.includes(this.transport.ich) ?? false;
  }
  wunsch(w: { bereit?: boolean; team?: number; name?: string }): void {
    this.transport.sende(this.transport.host, { art: 'lobbyWunsch', wunsch: w });
  }
  schliessen(): void {
    for (const a of this.abmelden) a();
    this.abmelden.length = 0;
    this.transport.schliessen();
  }
}

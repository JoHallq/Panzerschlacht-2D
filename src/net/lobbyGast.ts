/**
 * Lobby-Gast (3.2): hält den Zustand vom Host und schickt Wünsche (`lobbyWunsch`). Den Handschlag
 * (hallo mit Version und Name) macht der Transport.
 */
import { aktuellesProfil } from '../profil/aktuell';
import type { Aussehen } from '../profil/profil';
import { istStandardAussehen } from '../render/aussehen';
import { pruefeGrund, pruefeLobby, pruefeStart } from './hostDaten';
import { Meldungen, type LobbyQuelle } from './lobbyGemeinsam';
import type { AbbruchGrund, LobbyZustand, Platz, StartDaten } from './protokoll';
import { pruefeTechtree } from '../sim/techtree';
import type { TankBoni } from '../sim/world';
import type { Transport } from './transport';

export class LobbyGast implements LobbyQuelle {
  zustand: LobbyZustand | null = null;
  private readonly techtree: TankBoni | undefined;
  readonly istHost = false;
  /** Das Match hat begonnen (Daten vom Host). */
  startDaten: StartDaten | null = null;
  abgelehnt: AbbruchGrund | null = null;
  hostWeg = false;
  private readonly meldungen = new Meldungen();
  private readonly abmelden: (() => void)[] = [];
  /** Das Aussehen ist dem Host schon gemeldet. */
  private aussehenGemeldet = false;
  private poolGemeldet = false;

  /**
   * Der Name geht im Handschlag des Transports mit (loopbackGast bzw. peer.beitreten); Tech-Tree-Punkte
   * und das Aussehen aus der Garage schickt der Gast als Wunsch, sobald der Host ihm einen Platz gibt.
   */
  constructor(
    private readonly transport: Transport,
    techtree?: TankBoni,
    private readonly aussehen: Aussehen = aktuellesProfil().aussehen,
    private readonly pool?: number[],
  ) {
    this.techtree = pruefeTechtree(techtree);
    this.abmelden.push(
      transport.beiNachricht((von, n) => {
        if (von !== transport.host) return;
        if (n.art === 'lobby') {
          const lobby = pruefeLobby(n.lobby);
          if (!lobby) return;
          this.zustand = lobby;
          this.aussehenMelden();
          this.poolMelden();
          this.techtreeSenden();
        } else if (n.art === 'abgelehnt') this.abgelehnt = pruefeGrund(n.grund);
        else if (n.art === 'start') {
          if (this.startDaten) return;
          const start = pruefeStart(n.start, transport.ich);
          if (start) {
            this.startDaten = start;
            this.meldungen.meldeStart(start);
          } else this.abgelehnt = 'eingabe';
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

  /** Meine Tech-Tree-Punkte dem Host melden, sobald ich einen Platz habe und er sie noch nicht kennt. */
  private techtreeSenden(): void {
    const t = this.techtree;
    const platz = this.meinPlatz();
    if (!t || !platz) return;
    const k = platz.techtree;
    if (k && k.chassis === t.chassis && k.ketten === t.ketten && k.waffe === t.waffe) return;
    this.wunsch({ techtree: t });
  }

  /** Meinen eigenen Waffen-Pool dem Host melden, einmal, sobald ich einen Platz habe. */
  private poolMelden(): void {
    if (this.poolGemeldet || !this.pool || !this.meinPlatz()) return;
    this.poolGemeldet = true;
    this.wunsch({ pool: this.pool });
  }

  /** Mein Platz in der Lobby (erst da, wenn der Host mich aufgenommen hat). */
  meinPlatz(): Platz | undefined {
    return this.zustand?.plaetze.find((p) => p.peer === this.transport.ich);
  }
  istBereit(): boolean {
    return this.zustand?.bereit.includes(this.transport.ich) ?? false;
  }
  /** Beim ersten Lobby-Zustand mit meinem Platz: mein Aussehen an den Host (nur wenn nicht Standard). */
  private aussehenMelden(): void {
    if (this.aussehenGemeldet || !this.meinPlatz()) return;
    this.aussehenGemeldet = true;
    if (!istStandardAussehen(this.aussehen)) this.wunsch({ aussehen: this.aussehen });
  }
  wunsch(w: {
    bereit?: boolean;
    team?: number;
    name?: string;
    aussehen?: Aussehen;
    techtree?: TankBoni;
    pool?: number[];
  }): void {
    this.transport.sende(this.transport.host, { art: 'lobbyWunsch', wunsch: w });
  }
  schliessen(): void {
    for (const a of this.abmelden) a();
    this.abmelden.length = 0;
    this.transport.schliessen();
  }
}

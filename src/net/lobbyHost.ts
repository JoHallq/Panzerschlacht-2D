/**
 * Lobby-Host (3.2), rein und ohne Oberfläche, nur über das Transport-Interface. Der Host verwaltet
 * den Zustand (Code, Einstellungen, Plätze, Bereit-Liste) und schickt bei jeder Änderung `lobby`
 * an alle. Beim Start würfelt er die Map (`wurf`) und schickt `start`. Gäste nimmt der Transport
 * im Handschlag an (Annahme-Rückruf: voll, läuft); die Lobby liest den Namen aus dem hallo.
 */
import type { BotLevel } from '../bot/bot';
import { LOBBY_TEXTE } from '../i18n/online';
import { aktuellesProfil } from '../profil/aktuell';
import type { Aussehen } from '../profil/profil';
import { bereinigeAussehen, istStandardAussehen } from '../render/aussehen';
import { SEED_MAX } from '../sim/maps';
import { pruefeTechtree } from '../sim/techtree';
import { pruefePool } from '../sim/vorrat';
import type { TankBoni } from '../sim/world';
import { MAX_TEAMS, type Einstellungen } from '../ui/einstellungen';
import {
  MAX_PLAETZE,
  Meldungen,
  abgleichen,
  botPlatz,
  freierName,
  onlineEinstellungen,
  startProblem,
  type LobbyProblem,
  type LobbyQuelle,
} from './lobbyGemeinsam';
import { STANDARD_NAME, bereinigeName, gespeicherterName } from './name';
import type { AbbruchGrund, LobbyZustand, NetzNachricht, Platz, StartDaten } from './protokoll';
import type { Transport } from './transport';

/** Name des Hosts: der Standard-Name („SPIELER“) wird zu „SPIELER 1“. */
function hostAnzeigeName(name: string): string {
  const n = bereinigeName(name);
  return !n || n === STANDARD_NAME ? LOBBY_TEXTE.spielerNr(1) : n;
}

/** Name aus einer Nachricht; was kein Text ist, zählt als leer. */
function nameAus(roh: unknown): string {
  return typeof roh === 'string' ? bereinigeName(roh) : '';
}

export class LobbyHost implements LobbyQuelle {
  readonly zustand: LobbyZustand;
  readonly istHost = true;
  /** Das Match läuft schon: neue Gäste werden abgelehnt. */
  gestartet = false;
  private readonly meldungen = new Meldungen();
  private readonly abmelden: (() => void)[] = [];

  constructor(
    private readonly transport: Transport,
    code: string,
    einstellungen: Einstellungen,
    name = gespeicherterName(),
    techtree?: TankBoni,
    aussehen: Aussehen = aktuellesProfil().aussehen,
    pool?: number[],
  ) {
    const e = onlineEinstellungen(einstellungen);
    const plaetze: Platz[] = [
      { tankId: 0, team: 0, art: 'mensch', peer: transport.ich, name: hostAnzeigeName(name) },
      ...e.bots.map((b, i) => botPlatz(i + 1, b.team, b.stufe)),
    ];
    this.aussehenSetzen(plaetze[0]!, aussehen);
    const punkte = pruefeTechtree(techtree);
    if (punkte) plaetze[0]!.techtree = punkte;
    this.poolSetzen(plaetze[0]!, pool);
    this.zustand = { code, einstellungen: e, plaetze, bereit: [] };
    abgleichen(this.zustand);
    // der Transport fragt im Handschlag nach (die Version hat er schon geprüft)
    transport.annahme = (peer) => this.pruefeAnnahme(peer);
    this.abmelden.push(
      transport.beiNachricht((von, n) => this.nachricht(von, n)),
      transport.beiVerbindung((peer, da) => {
        if (!da) this.gastWeg(peer);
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

  private geaendert(): void {
    abgleichen(this.zustand);
    if (!this.gestartet) this.transport.sende('alle', { art: 'lobby', lobby: this.zustand });
    this.meldungen.melde();
  }

  /** Aussehen eines Platzes setzen, begrenzt auf gültige Indizes; Standard wird nicht gespeichert. */
  private aussehenSetzen(platz: Platz, roh: unknown): void {
    const a = bereinigeAussehen(roh);
    if (istStandardAussehen(a)) delete platz.aussehen;
    else platz.aussehen = a;
  }

  /** Eigenen Waffen-Pool eines Platzes setzen, nur wenn er gültig ist (ids, keine Doppelten, mindestens 8). */
  private poolSetzen(platz: Platz, roh: unknown): void {
    const pool = pruefePool(roh);
    if (pool) platz.pool = pool;
    else delete platz.pool;
  }

  // ----- Änderungen durch den Host -----

  /** Neue Einstellungen aus dem Game-Creator-Editor; die Bots kommen weiter aus den Plätzen. */
  einstellungenSetzen(e: Einstellungen): void {
    const neu = onlineEinstellungen(e);
    neu.bots = this.zustand.einstellungen.bots;
    this.zustand.einstellungen = neu;
    // geänderte Regeln: die Gäste bestätigen noch einmal
    this.zustand.bereit = [];
    this.geaendert();
  }
  hostName(name: string): void {
    const n = bereinigeName(name);
    if (n) this.zustand.plaetze[0]!.name = n;
    this.geaendert();
  }
  teamSetzen(tankId: number, team: number): void {
    const p = this.zustand.plaetze[tankId];
    if (!p) return;
    p.team = Math.min(MAX_TEAMS - 1, Math.max(0, Math.round(team)));
    this.geaendert();
  }
  stufeSetzen(tankId: number, stufe: BotLevel): void {
    const p = this.zustand.plaetze[tankId];
    if (p?.art !== 'bot') return;
    p.stufe = stufe;
    this.geaendert();
  }
  botDazu(): void {
    if (this.zustand.plaetze.length >= MAX_PLAETZE) return;
    this.zustand.plaetze.push(botPlatz(this.zustand.plaetze.length, 1));
    this.geaendert();
  }
  /** Nimmt einen Bot-Platz weg (mindestens zwei Plätze bleiben). */
  botWeg(tankId: number): void {
    const z = this.zustand;
    if (z.plaetze[tankId]?.art !== 'bot' || z.plaetze.length <= 2) return;
    z.plaetze.splice(tankId, 1);
    this.geaendert();
  }

  // ----- Start -----

  startProblem(): LobbyProblem | null {
    return startProblem(this.zustand, this.transport.ich);
  }
  /** Startet, wenn alle Gäste bereit sind; würfelt die Map (wurf) und schickt `start` an alle. */
  start(wurf = 1 + Math.floor(Math.random() * SEED_MAX)): StartDaten | null {
    if (this.gestartet || this.startProblem()) return null;
    const daten: StartDaten = {
      einstellungen: structuredClone(this.zustand.einstellungen),
      wurf,
      plaetze: structuredClone(this.zustand.plaetze),
    };
    this.gestartet = true;
    this.transport.sende('alle', { art: 'start', start: daten });
    this.meldungen.meldeStart(daten);
    return daten;
  }

  schliessen(): void {
    this.transport.annahme = null;
    for (const a of this.abmelden) a();
    this.abmelden.length = 0;
    this.transport.schliessen();
  }

  // ----- Nachrichten der Gäste -----

  /**
   * Annahme-Rückruf des Transports: bekannte Gäste (Wiederkehrer) dürfen herein, solange das Match
   * nicht läuft; neue nicht, wenn das Match läuft oder kein Platz mehr frei ist.
   */
  private pruefeAnnahme(peer: string): AbbruchGrund | null {
    if (this.gestartet) return 'laeuft';
    const z = this.zustand;
    if (z.plaetze.some((p) => p.peer === peer)) return null;
    const frei = z.plaetze.some((p) => p.art === 'bot') || z.plaetze.length < MAX_PLAETZE;
    return frei ? null : 'voll';
  }

  private nachricht(von: string, n: NetzNachricht): void {
    const z = this.zustand;
    if (n.art === 'hallo') {
      const platz = z.plaetze.find((p) => p.peer === von);
      if (platz) {
        // Wiederkehrer: der Platz bleibt, nur der Name kann neu sein
        const name = nameAus(n.name);
        if (name && name !== STANDARD_NAME) platz.name = name;
        return this.geaendert();
      }
      // Version, „voll“ und „läuft“ hat der Transport im Handschlag schon geprüft (annahme)
      if (this.gestartet) return;
      const frei = z.plaetze.find((p) => p.art === 'bot');
      const name = nameAus(n.name);
      const eigener = !name || name === STANDARD_NAME ? freierName(z.plaetze) : name;
      if (frei) {
        Object.assign(frei, { art: 'mensch', peer: von, name: eigener });
        delete frei.stufe;
        delete frei.aussehen;
        delete frei.pool;
      } else if (z.plaetze.length < MAX_PLAETZE) {
        z.plaetze.push({
          tankId: z.plaetze.length,
          team: 1,
          art: 'mensch',
          peer: von,
          name: eigener,
        });
      } else return;
      this.geaendert();
    } else if (n.art === 'lobbyWunsch') {
      const platz = z.plaetze.find((p) => p.peer === von);
      if (!platz || this.gestartet) return;
      // die Nachricht kommt von außen: nur Felder mit dem richtigen Typ zählen
      const w: Partial<Record<string, unknown>> | null = n.wunsch;
      if (typeof w !== 'object' || w === null) return;
      if (typeof w.bereit === 'boolean') {
        z.bereit = z.bereit.filter((b) => b !== von);
        if (w.bereit) z.bereit.push(von);
      }
      if (typeof w.team === 'number' && Number.isFinite(w.team))
        platz.team = Math.min(MAX_TEAMS - 1, Math.max(0, Math.round(w.team)));
      if (w.name !== undefined) platz.name = nameAus(w.name) || platz.name;
      if (w.aussehen !== undefined) this.aussehenSetzen(platz, w.aussehen);
      if (w.pool !== undefined) this.poolSetzen(platz, w.pool);
      if (w.techtree !== undefined) {
        // Peer-to-Peer lässt sich das nicht absichern: der Host prüft nur das Höchstmaß
        const punkte = pruefeTechtree(w.techtree);
        if (punkte) platz.techtree = punkte;
        else delete platz.techtree;
        z.bereit = z.bereit.filter((b) => b !== von);
      }
      this.geaendert();
    }
  }

  /** Ein Gast ist weg: sein Platz wird wieder ein Bot. */
  private gastWeg(peer: string): void {
    if (this.gestartet) return;
    const platz = this.zustand.plaetze.find((p) => p.peer === peer);
    if (!platz) return;
    Object.assign(platz, { art: 'bot', stufe: 'mittel' as BotLevel });
    delete platz.peer;
    delete platz.aussehen;
    delete platz.techtree;
    delete platz.pool;
    this.zustand.bereit = this.zustand.bereit.filter((b) => b !== peer);
    this.geaendert();
  }
}

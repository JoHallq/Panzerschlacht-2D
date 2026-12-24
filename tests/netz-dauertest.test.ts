/**
 * Dauertest für Etappe 3: Lobby (Host + 2 Gäste) über LoopbackHub mit zufälliger Verzögerung, alle
 * bereit, Start, baueMatch, ein Lockstep je Teilnehmer, Match bis zum Ende. Danach müssen alle
 * dieselbe Prüfsumme und denselben Sieger haben. Zweiter Fall: Ein Gast fällt dauerhaft aus und
 * verliert nach 30 s bei allen gleich.
 *
 * Der Lockstep-Aufbau steckt in baueLockstep(): Das ist die einzige Stelle, die sich ändert, wenn
 * sich die Lockstep-API ändert (z. B. Bots rechnen nur noch beim Host).
 */
import { describe, expect, it } from 'vitest';
import { BotPlayer } from '../src/bot/bot';
import { GETRENNT_TAKTE, Lockstep } from '../src/net/lockstep';
import { LobbyGast, LobbyHost, baueMatch } from '../src/net/lobby';
import { loopbackGast, loopbackHost } from '../src/net/loopbackHandschlag';
import type { StartDaten } from '../src/net/protokoll';
import { LoopbackHub, type Transport } from '../src/net/transport';
import { Rng } from '../src/sim/rng';
import type { Match } from '../src/sim/turn';
import type { Input } from '../src/sim/world';
import { standardEinstellungen } from '../src/ui/einstellungen';

/** Ein Browser: Lobby, später Match und Lockstep. */
interface Browser {
  peer: string;
  transport: Transport;
  lobby: LobbyHost | LobbyGast;
  start: StartDaten | null;
  match?: Match;
  lokal?: number;
  lockstep?: Lockstep;
  /** Steuert den lokalen Menschen (hier ein Bot als Ersatz für Tastatur und Maus). */
  lenker?: BotPlayer;
  weg: boolean;
}

/**
 * Baut aus den Startdaten das Match und den Lockstep dieses Browsers (so wie die App es tut):
 * Menschen = Plätze mit art 'mensch', Bots rechnet nur der Host (botIds).
 */
function baueLockstep(b: Browser, daten: StartDaten): void {
  const om = baueMatch(daten, b.peer);
  const menschen = daten.plaetze
    .filter((p) => p.art === 'mensch')
    .map((p) => ({ tankId: p.tankId, peer: p.peer! }));
  const bots = om.steuerer
    .filter((s) => s.art === 'bot')
    .map((s) => new BotPlayer(s.tankId, s.stufe ?? 'mittel'));
  b.match = om.match;
  b.lokal = om.lokal;
  b.lenker = new BotPlayer(om.lokal, 'mittel');
  const host = b.transport.ich === b.transport.host;
  b.lockstep = new Lockstep(
    om.match,
    b.transport,
    menschen,
    (m) => (host ? bots.map((bot) => bot.input(m)).filter((x): x is Input => x !== null) : []),
    { botIds: bots.map((bot) => bot.tankId), hostGnade: !host },
  );
  // nach einem Wiedereinstieg ist das Match ein neues Objekt
  b.lockstep.beiMatchErsetzt = (m) => (b.match = m);
}

/** Menschen-Eingabe für diesen Frame (hier der Bot-Lenker). */
function menschenEingabe(b: Browser): Input | null {
  return b.lenker!.input(b.match!);
}

class Lauf {
  readonly hub = new LoopbackHub();
  readonly browser: Browser[] = [];
  frame = 0;

  /**
   * Startschranke: Alle bauen ihren Lockstep erst, wenn alle den Start haben. Ohne Schranke baut
   * jeder beim Eintreffen von `start` (so macht es die App); dann gehen die ersten Eingaben des
   * Hosts an Gäste verloren, die noch keinen Lockstep haben (siehe letzter Test).
   */
  constructor(
    seed: number,
    private readonly schranke = true,
  ) {
    const rng = new Rng(seed);
    // Stern um den Host: Gäste untereinander sind langsamer als der Weg zum Host (wie im echten Netz)
    this.hub.verzoegerung = (von, an) => (von === 'h' || an === 'h' ? rng.int(0, 4) : 9);
    const e = standardEinstellungen();
    e.rundenLimit = true;
    e.runden = 3;
    e.zugzeit = 20;
    const host = new LobbyHost(loopbackHost(this.hub.teilnehmer('h'), 'HOST'), 'ABCDE', e, 'OTTO');
    this.neu('h', host);
    for (const [i, name] of ['ANNA', 'BERT'].entries()) {
      const id = `g${i + 1}`;
      this.neu(id, new LobbyGast(loopbackGast(this.hub.teilnehmer(id), name)));
    }
  }

  private neu(peer: string, lobby: LobbyHost | LobbyGast): void {
    const b: Browser = {
      peer,
      transport: undefined as never,
      lobby,
      start: null,
      weg: false,
    };
    // der Transport steckt in der Lobby; für den Lockstep gebraucht
    b.transport = (lobby as unknown as { transport: Transport }).transport;
    lobby.beiStart((daten) => (b.start = daten));
    this.browser.push(b);
  }

  /** Ein Bild: Lobby oder Match, dann ein Takt im Netz. */
  bild(): void {
    for (const b of this.browser) {
      if (b.weg) continue;
      if (b.start && !b.lockstep && (!this.schranke || this.browser.every((x) => x.start))) {
        baueLockstep(b, b.start);
      }
      const ls = b.lockstep;
      if (!ls) continue;
      ls.eingabe(b.lokal!, menschenEingabe(b));
      ls.takt();
    }
    this.hub.takt();
    this.frame++;
  }

  lauf(bis: () => boolean, max: number): void {
    for (let i = 0; i < max && !bis(); i++) this.bild();
    if (!bis()) throw new Error(`nicht fertig nach ${max} Bildern`);
  }

  /** Lobby: alle Gäste bereit, dann startet der Host. */
  lobbyBisStart(): void {
    const host = this.browser[0]!.lobby as LobbyHost;
    this.lauf(() => host.zustand.plaetze.filter((p) => p.art === 'mensch').length === 3, 100);
    for (const b of this.browser.slice(1)) (b.lobby as LobbyGast).wunsch({ bereit: true });
    this.lauf(() => host.startProblem() === null, 100);
    expect(host.start(4242)).not.toBeNull();
    this.lauf(() => this.browser.every((b) => b.start !== null), 100);
  }

  fertig(b: Browser): boolean {
    return b.lockstep?.zustand === 'beendet' || b.lockstep?.zustand === 'abgebrochen';
  }
}

describe('Dauertest Netzspiel', { timeout: 60000 }, () => {
  it('Host und zwei Gäste spielen ein Match mit zufälliger Verzögerung bis zum Ende', () => {
    const l = new Lauf(11);
    l.lobbyBisStart();
    const host = l.browser[0]!;
    expect((host.lobby as LobbyHost).zustand.plaetze.map((p) => p.name).sort()).toEqual([
      'ANNA',
      'BERT',
      'BOT 3',
      'OTTO',
    ]);
    l.lauf(() => l.browser.every((b) => l.fertig(b)), 120000);
    const erster = l.browser[0]!;
    for (const b of l.browser) {
      expect(b.lockstep!.zustand, b.peer).toBe('beendet');
      expect(b.lockstep!.grund, b.peer).toBeNull();
      expect(b.match!.phase).toBe('over');
      expect(b.match!.hash(), b.peer).toBe(erster.match!.hash());
      expect(b.match!.winner, b.peer).toBe(erster.match!.winner);
      expect(b.lockstep!.tick, b.peer).toBe(erster.lockstep!.tick);
    }
  });

  // Früher gefundener Fehler: Wer seinen Lockstep erst beim Eintreffen von `start` baut, verpasste
  // die ersten Eingaben des Hosts. Jetzt schickt ein wartender Lockstep seine Eingaben erneut.
  it('Lockstep baut jeder beim Eintreffen von start (ohne Startschranke)', () => {
    const l = new Lauf(11, false);
    l.lobbyBisStart();
    l.lauf(() => l.browser.every((b) => l.fertig(b)), 120000);
    const erster = l.browser[0]!;
    for (const b of l.browser) {
      expect(b.lockstep!.zustand, b.peer).toBe('beendet');
      expect(b.match!.hash(), b.peer).toBe(erster.match!.hash());
    }
  });

  it('ein Gast trennt sich dauerhaft: nach 30 s verliert er bei allen gleich', () => {
    const l = new Lauf(5);
    l.lobbyBisStart();
    const [h, g1, g2] = l.browser as [Browser, Browser, Browser];
    // ein paar Sekunden spielen, dann fällt Gast 2 (BERT) für immer aus
    l.lauf(() => l.frame >= 300, 1000);
    l.hub.trennen(g2.peer);
    g2.weg = true;
    const tankWeg = g2.lokal!;
    const trennFrame = l.frame;
    const tank = (): number => h.match!.world.tank(tankWeg)!.hp;
    // vor Ablauf der 30 Sekunden gibt er nicht auf, danach gleich bei allen
    l.lauf(() => l.frame >= trennFrame + GETRENNT_TAKTE - 120 || tank() === 0, 5000);
    expect(tank()).toBeGreaterThan(0);
    l.lauf(() => tank() === 0, 1000);
    expect(l.frame - trennFrame).toBeGreaterThanOrEqual(GETRENNT_TAKTE - 120);
    expect(l.frame - trennFrame).toBeLessThan(GETRENNT_TAKTE + 120);
    l.lauf(() => l.fertig(h) && l.fertig(g1), 150000);
    for (const b of [h, g1]) {
      expect(b.lockstep!.zustand, b.peer).toBe('beendet');
      expect(b.lockstep!.grund, b.peer).toBeNull();
      expect(b.match!.hash(), b.peer).toBe(h.match!.hash());
      expect(b.match!.winner, b.peer).toBe(h.match!.winner);
      expect(b.match!.world.tank(tankWeg)!.hp, b.peer).toBe(0);
    }
  });
});

import { describe, expect, it } from 'vitest';
import { eingabeNachricht } from '../src/net/lockstepDraht';
import { BotPlayer } from '../src/bot/bot';
import { GETRENNT_TAKTE, Lockstep } from '../src/net/lockstep';
import { LoopbackHub } from '../src/net/transport';
import { Rng } from '../src/sim/rng';
import { Match, type MatchOptions } from '../src/sim/turn';
import type { Input } from '../src/sim/world';

const SEED = 77;
const AUFBAU = [
  { team: 0, col: 130 },
  { team: 1, col: 800 },
  { team: 2, col: 1470 },
];
const OPTIONEN: MatchOptions = { windMax: 10, roundLimit: 3, turnSeconds: 20 };

interface Teil {
  id: string;
  ls: Lockstep;
  fahrer: Map<number, BotPlayer>;
  ersetzt: number;
  pausiert: boolean;
  /** Wie oft die Bot-Rückruf-Funktion hier gerufen wurde. */
  botRufe: number;
}

/** Host A (Panzer 0), Gäste B (1) und C (2), optional ein Bot-Panzer 3, den nur der Host rechnet. */
class Versuch {
  readonly hub = new LoopbackHub();
  readonly teile: Teil[] = [];
  frame = 0;

  constructor(mitBot: boolean) {
    const rng = new Rng(3);
    this.hub.verzoegerung = (von, an) => (von === 'A' || an === 'A' ? rng.int(0, 3) : 7);
    const setups = mitBot ? [...AUFBAU, { team: 3, col: 400 }] : AUFBAU;
    const menschen = [
      { tankId: 0, peer: 'A' },
      { tankId: 1, peer: 'B' },
      { tankId: 2, peer: 'C' },
    ];
    const hostBots = new Map<number, BotPlayer>();
    if (mitBot) hostBots.set(3, new BotPlayer(3, 'mittel'));
    for (const id of ['A', 'B', 'C']) {
      const match = Match.create(SEED, setups, OPTIONEN);
      const transport = this.hub.teilnehmer(id);
      const teil: Teil = {
        id,
        ls: null as unknown as Lockstep,
        fahrer: new Map(),
        ersetzt: 0,
        pausiert: false,
        botRufe: 0,
      };
      teil.ls = new Lockstep(
        match,
        transport,
        menschen,
        (m) => {
          teil.botRufe++;
          return [...hostBots.values()].map((b) => b.input(m)).filter((x): x is Input => !!x);
        },
        { botIds: mitBot ? [3] : [], hostGnade: id !== 'A' },
      );
      teil.ls.beiMatchErsetzt = () => teil.ersetzt++;
      for (const m of menschen)
        if (m.peer === id) teil.fahrer.set(m.tankId, new BotPlayer(m.tankId, 'mittel'));
      this.teile.push(teil);
    }
  }

  teil(id: string): Teil {
    return this.teile.find((t) => t.id === id)!;
  }

  bild(): void {
    for (const t of this.teile) {
      if (t.pausiert) continue;
      for (const [id, bot] of t.fahrer) t.ls.eingabe(id, bot.input(t.ls.match));
      t.ls.takt();
    }
    this.hub.takt();
    this.frame++;
  }

  lauf(bedingung?: () => boolean, max = 80000): void {
    for (let i = 0; i < max; i++) {
      if (bedingung?.()) return;
      if (this.teile.every((t) => t.ls.zustand === 'beendet' || t.ls.zustand === 'abgebrochen'))
        return;
      this.bild();
    }
    throw new Error('Match nicht fertig geworden');
  }

  gleich(): void {
    const erster = this.teile[0]!.ls;
    for (const t of this.teile) {
      expect(t.ls.zustand, t.id).toBe('beendet');
      expect(t.ls.match.hash(), t.id).toBe(erster.match.hash());
      expect(t.ls.match.winner, t.id).toBe(erster.match.winner);
      expect(t.ls.tick, t.id).toBe(erster.tick);
    }
  }
}

describe('Bots nur beim Host', { timeout: 120000 }, () => {
  it('Gäste rechnen keine Bots, alle haben dasselbe Ergebnis', () => {
    const v = new Versuch(true);
    v.lauf();
    v.gleich();
    expect(v.teil('A').botRufe).toBeGreaterThan(0);
    expect(v.teil('B').botRufe).toBe(0);
    expect(v.teil('C').botRufe).toBe(0);
    // der Bot-Panzer hat tatsächlich gespielt: ein Schuss ist gefallen
    expect(v.teil('B').ls.match.world.shotsFired).toBeGreaterThan(0);
  });

  it('ein Bot-Panzer als Eingabe eines Gastes wird abgelehnt', () => {
    const v = new Versuch(true);
    v.lauf(() => v.frame >= 20);
    const b = v.teil('B');
    // B gibt sich als Besitzer des Bot-Panzers aus
    (b.ls as unknown as { transport: { sende: (a: string, n: unknown) => void } }).transport.sende(
      'alle',
      eingabeNachricht(b.ls.tick + 3, 3, { tankId: 3, move: 0, angle: 0, power: 10 }),
    );
    v.lauf();
    expect(v.teil('B').ls.grund).toBe('eingabe');
    for (const id of ['A', 'C']) expect(v.teil(id).ls.zustand).toBe('beendet');
    expect(v.teil('C').ls.match.hash()).toBe(v.teil('A').ls.match.hash());
  });
});

describe('Wiedereinstieg', { timeout: 120000 }, () => {
  it('Gast trennt sich, kommt nach 10 s wieder: bekommt den Stand, alle gleich', () => {
    const v = new Versuch(true);
    v.lauf(() => v.frame >= 1500);
    v.hub.trennen('C');
    v.teil('C').pausiert = true;
    for (let i = 0; i < 600; i++) v.bild();
    expect(v.teil('A').ls.zustand).toBe('wartet');
    expect(v.teil('A').ls.wartetAuf()).toContain(2);
    expect(v.teil('A').ls.getrenntRest(2)).toBeLessThan(GETRENNT_TAKTE);
    v.teil('C').pausiert = false;
    v.hub.verbinden('C');
    v.lauf();
    v.gleich();
    expect(v.teil('C').ersetzt).toBe(1);
    expect(v.teil('B').ersetzt).toBe(0);
    expect(v.teil('A').ls.hatAufgegeben(2)).toBe(false);
  });

  it('mehrfach getrennt und wiedergekommen, auch kurz vor der nächsten Runde', () => {
    const v = new Versuch(false);
    for (const rund of [400, 1900, 3200]) {
      v.lauf(() => v.frame >= rund);
      v.hub.trennen('B');
      v.teil('B').pausiert = true;
      for (let i = 0; i < 300; i++) v.bild();
      v.teil('B').pausiert = false;
      v.hub.verbinden('B');
    }
    v.lauf();
    v.gleich();
    expect(v.teil('B').ersetzt).toBeGreaterThan(0);
  });

  it('nach 30 Sekunden gibt der Getrennte auf, die anderen spielen weiter und enden gleich', () => {
    const v = new Versuch(true);
    v.lauf(() => v.frame >= 300);
    v.hub.trennen('C');
    v.teil('C').pausiert = true;
    for (let i = 0; i < GETRENNT_TAKTE + 120; i++) v.bild();
    expect(v.teil('A').ls.hatAufgegeben(2)).toBe(true);
    v.lauf(() => v.teil('A').ls.zustand === 'beendet' && v.teil('B').ls.zustand === 'beendet');
    expect(v.teil('A').ls.match.hash()).toBe(v.teil('B').ls.match.hash());
    expect(v.teil('A').ls.match.world.tank(2)!.hp).toBe(0);
  });

  it('Gast wartet auf den Host bis zu 30 Sekunden (hostGnade), danach host-weg', () => {
    const v = new Versuch(false);
    v.lauf(() => v.frame >= 200);
    v.hub.trennen('A');
    v.teil('A').pausiert = true;
    for (let i = 0; i < 600; i++) v.bild();
    expect(v.teil('B').ls.zustand).toBe('wartet');
    for (let i = 0; i < GETRENNT_TAKTE; i++) v.bild();
    expect(v.teil('B').ls.zustand).toBe('abgebrochen');
    expect(v.teil('B').ls.grund).toBe('host-weg');
  });
});

describe('Start', { timeout: 120000 }, () => {
  it('ein Gast, der erst nach dem Host startet, holt dessen erste Eingaben nach', () => {
    const hub = new LoopbackHub();
    const menschen = [
      { tankId: 0, peer: 'A' },
      { tankId: 1, peer: 'B' },
    ];
    const baue = (id: string): Lockstep =>
      new Lockstep(Match.create(SEED, AUFBAU.slice(0, 2), OPTIONEN), hub.teilnehmer(id), menschen);
    const a = baue('A');
    const fahrer = new BotPlayer(0, 'mittel');
    for (let i = 0; i < 20; i++) {
      a.eingabe(0, fahrer.input(a.match));
      a.takt();
      hub.takt();
    }
    const b = baue('B');
    const fb = new BotPlayer(1, 'mittel');
    for (let i = 0; i < 400; i++) {
      a.eingabe(0, fahrer.input(a.match));
      b.eingabe(1, fb.input(b.match));
      a.takt();
      b.takt();
      hub.takt();
    }
    expect(a.tick).toBeGreaterThan(100);
    expect(b.tick).toBeGreaterThan(100);
    expect(a.zustand).not.toBe('abgebrochen');
    expect(b.zustand).not.toBe('abgebrochen');
  });
});

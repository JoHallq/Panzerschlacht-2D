import { describe, expect, it } from 'vitest';
import { eingabeNachricht } from '../src/net/lockstepDraht';
import { BotPlayer } from '../src/bot/bot';
import { GETRENNT_TAKTE, Lockstep, VERZOEGERUNG } from '../src/net/lockstep';
import { LoopbackHub, type Transport } from '../src/net/transport';
import { Rng } from '../src/sim/rng';
import { Match, type MatchOptions } from '../src/sim/turn';
import type { Input } from '../src/sim/world';

const SEED = 2024;
const AUFBAU = [
  { team: 0, col: 130 },
  { team: 1, col: 800 },
  { team: 2, col: 1470 },
];
const OPTIONEN: MatchOptions = { windMax: 10, roundLimit: 2, turnSeconds: 20 };

interface Teilnehmer {
  id: string;
  match: Match;
  ls: Lockstep;
  transport: Transport;
  /** Eingaben, die dieser Browser gerechnet hat (zum Nachspielen ohne Netz). */
  aufnahme: Input[][];
  lenker: Map<number, BotPlayer | null>;
  pausiert: boolean;
}

interface Aufbau {
  /** Panzer-id → Name des Peers; Panzer ohne Eintrag sind Bots. */
  menschen: Record<number, string>;
  steuerung?: 'bot' | 'skript';
  verzoegerung?: number;
}

/** Aufgezeichnete Eingaben eines „Menschen“: hin und her fahren, ab und zu schießen. */
function skript(tankId: number, tick: number): Input {
  return {
    tankId,
    move: Math.floor(tick / 40) % 2 === 0 ? 1 : -1,
    angle: 400 + ((tick + tankId * 30) % 40) * 5,
    power: 55 + (tick % 20),
    confirm: tick % 500 === 499,
  };
}

class Versuch {
  readonly hub = new LoopbackHub();
  readonly teilnehmer: Teilnehmer[] = [];
  frame = 0;
  /** Wenn gesetzt, wählt die Skript-Steuerung diese Waffe. */
  waffenWahl: number | undefined;

  constructor(readonly aufbau: Aufbau) {
    const rng = new Rng(7);
    const grenze = aufbau.verzoegerung ?? 4;
    // Stern um den Host A: Gäste untereinander sind langsamer als der Weg zum Host, so hat der Host
    // immer mindestens alles, was ein Gast hat (wie beim Weiterreichen im echten Netz)
    this.hub.verzoegerung = (von, an) =>
      von === 'A' || an === 'A' ? rng.int(0, grenze) : 2 * grenze + 1;
    const peers = [...new Set(Object.values(aufbau.menschen))];
    const menschen = Object.entries(aufbau.menschen).map(([id, peer]) => ({
      tankId: Number(id),
      peer,
    }));
    for (const id of peers) {
      const match = Match.create(SEED, AUFBAU, OPTIONEN);
      const aufnahme: Input[][] = [];
      const mitschreiben = (m: Match): void => {
        const schritt = m.step.bind(m);
        m.step = (eingaben: readonly Input[] = []): void => {
          aufnahme.push(eingaben.map((i) => ({ ...i })));
          schritt(eingaben);
        };
      };
      mitschreiben(match);
      const fueller = AUFBAU.map((_, i) => i)
        .filter((i) => aufbau.menschen[i] === undefined)
        .map((i) => new BotPlayer(i, 'mittel'));
      const transport = this.hub.teilnehmer(id);
      const ls = new Lockstep(match, transport, menschen, (m) =>
        fueller.map((b) => b.input(m)).filter((x): x is Input => x !== null),
      );
      // Wiedereinstieg: das Match wird ersetzt, die Aufnahme beginnt dann beim Haltepunkt
      const eintrag: Teilnehmer = {
        id,
        match,
        ls,
        transport,
        aufnahme,
        lenker: new Map(),
        pausiert: false,
      };
      ls.beiMatchErsetzt = (neu) => {
        aufnahme.length = ls.tick;
        mitschreiben(neu);
        eintrag.match = neu;
      };
      const lenker = eintrag.lenker as Map<number, BotPlayer | null>;
      for (const mensch of menschen) {
        if (mensch.peer === id) {
          lenker.set(
            mensch.tankId,
            aufbau.steuerung === 'skript' ? null : new BotPlayer(mensch.tankId, 'mittel'),
          );
        }
      }
      this.teilnehmer.push(eintrag);
    }
  }

  tn(id: string): Teilnehmer {
    return this.teilnehmer.find((t) => t.id === id)!;
  }

  /** Ein Bild: jeder Browser gibt seine Eingaben ab und taktet, dann läuft das Netz einen Takt. */
  bild(): void {
    for (const t of this.teilnehmer) {
      if (t.pausiert) continue;
      for (const [id, bot] of t.lenker) {
        t.ls.eingabe(
          id,
          bot ? bot.input(t.match) : { ...skript(id, t.ls.tick), weaponId: this.waffenWahl },
        );
      }
      t.ls.takt();
    }
    this.hub.takt();
    this.frame++;
  }

  /** Läuft, bis alle fertig oder abgebrochen sind (oder bedingung wahr wird). */
  lauf(bedingung?: () => boolean, max = 60000): void {
    for (let i = 0; i < max; i++) {
      if (bedingung?.()) return;
      if (
        this.teilnehmer.every((t) => t.ls.zustand === 'beendet' || t.ls.zustand === 'abgebrochen')
      )
        return;
      this.bild();
    }
    throw new Error('Match nicht fertig geworden');
  }
}

/** Dasselbe Match ohne Netz mit den aufgezeichneten Eingaben. */
function nachspielen(aufnahme: Input[][]): Match {
  const m = Match.create(SEED, AUFBAU, OPTIONEN);
  for (const e of aufnahme) m.step(e);
  return m;
}

/** B ist ausgeschlossen (Grund), sein Panzer zerstört, alle anderen spielen gleich zu Ende. */
function pruefeAusgeschlossen(v: Versuch, name: string, grund = 'eingabe'): void {
  const b = v.tn('B');
  expect(b.ls.zustand, name).toBe('abgebrochen');
  expect(b.ls.grund, name).toBe(grund);
  const rest = v.teilnehmer.filter((t) => t !== b);
  for (const t of rest) {
    expect(t.ls.zustand, `${name} ${t.id}`).toBe('beendet');
    expect(t.match.world.tank(1)!.hp, `${name} ${t.id}`).toBe(0);
    expect(t.match.hash(), `${name} ${t.id}`).toBe(rest[0]!.match.hash());
  }
}

function pruefeAlleGleich(v: Versuch): void {
  const erster = v.teilnehmer[0]!;
  for (const t of v.teilnehmer) {
    expect(t.ls.zustand, t.id).toBe('beendet');
    expect(t.match.hash(), t.id).toBe(erster.match.hash());
    expect(t.match.winner).toBe(erster.match.winner);
    expect(t.aufnahme.length).toBe(erster.aufnahme.length);
  }
  const ref = nachspielen(erster.aufnahme);
  expect(ref.phase).toBe('over');
  expect(ref.hash()).toBe(erster.match.hash());
  expect(ref.winner).toBe(erster.match.winner);
}

describe('Lockstep', { timeout: 120000 }, () => {
  it('zwei Menschen (Bot-Eingaben) und ein Bot als Füller: alle rechnen dasselbe', () => {
    const v = new Versuch({ menschen: { 0: 'A', 1: 'B' } });
    v.lauf();
    pruefeAlleGleich(v);
  });

  it('drei Menschen mit aufgezeichneten Eingaben und langen Laufzeiten', () => {
    const v = new Versuch({
      menschen: { 0: 'A', 1: 'B', 2: 'C' },
      steuerung: 'skript',
      verzoegerung: 9,
    });
    let gewartet = false;
    v.lauf(() => {
      gewartet ||= v.teilnehmer.some((t) => t.ls.zustand === 'wartet');
      return false;
    });
    pruefeAlleGleich(v);
    expect(gewartet).toBe(true);
  });

  it('ein Mensch allein mit Bots rechnet auch ohne Netz-Gegenüber', () => {
    const v = new Versuch({ menschen: { 1: 'A' } });
    v.lauf();
    pruefeAlleGleich(v);
  });

  it('wartet, wenn eine Eingabe fehlt, und macht danach weiter', () => {
    const v = new Versuch({ menschen: { 0: 'A', 1: 'B' }, steuerung: 'skript' });
    v.lauf(() => v.frame >= 100);
    v.tn('B').pausiert = true;
    v.lauf(() => v.frame >= 200);
    const a = v.tn('A');
    expect(a.ls.zustand).toBe('wartet');
    expect(a.ls.wartetAuf()).toEqual([1]);
    expect(a.ls.warteTakte).toBeGreaterThan(50);
    const tick = a.ls.tick;
    v.lauf(() => v.frame >= 300);
    expect(a.ls.tick).toBe(tick);
    v.tn('B').pausiert = false;
    v.lauf(() => a.ls.tick > tick + 20);
    expect(a.ls.zustand).not.toBe('abgebrochen');
  });

  it('holt Rückstand mit mehreren Schritten pro Aufruf auf, aber höchstens vier', () => {
    const v = new Versuch({ menschen: { 0: 'A', 1: 'B' }, steuerung: 'skript' });
    v.lauf(() => v.frame >= 60);
    v.tn('B').pausiert = true;
    v.lauf(() => v.frame >= 100);
    v.tn('B').pausiert = false;
    let maximal = 0;
    for (let i = 0; i < 100; i++) {
      const vorher = v.tn('A').ls.tick;
      v.bild();
      maximal = Math.max(maximal, v.tn('A').ls.tick - vorher);
    }
    expect(maximal).toBeLessThanOrEqual(4);
  });

  it('abweichende Prüfsumme zu zweit: beide brechen ab', () => {
    const v = new Versuch({ menschen: { 0: 'A', 1: 'B' } });
    v.lauf(() => v.frame >= 100);
    v.tn('B').match.world.tanks[2]!.hp -= 1; // heimliche Änderung nur in einem Browser
    v.lauf();
    for (const t of v.teilnehmer) {
      expect(t.ls.zustand, t.id).toBe('abgebrochen');
      expect(t.ls.grund, t.id).toBe('pruefsumme');
    }
  });

  it('abweichende Prüfsumme zu dritt: nur der Abweichler ist raus', () => {
    const v = new Versuch({ menschen: { 0: 'A', 1: 'B', 2: 'C' } });
    v.lauf(() => v.frame >= 100);
    v.tn('B').match.world.tanks[2]!.hp -= 1;
    v.lauf();
    pruefeAusgeschlossen(v, 'Prüfsumme', 'pruefsumme');
  });

  it('ein Gast kann das Match nicht für alle abbrechen', () => {
    const v = new Versuch({ menschen: { 0: 'A', 1: 'B', 2: 'C' } });
    v.lauf(() => v.frame >= 100);
    v.tn('B').transport.sende('alle', { art: 'abbruch', grund: 'host-weg' });
    v.lauf(() => v.tn('A').match.world.tank(1)!.hp === 0, 200);
    v.tn('B').ls.schliessen();
    v.teilnehmer.splice(1, 1);
    v.lauf();
    const [a, c] = [v.tn('A'), v.tn('C')];
    expect([a.ls.zustand, c.ls.zustand]).toEqual(['beendet', 'beendet']);
    expect(c.match.hash()).toBe(a.match.hash());
  });

  it('eine Lücke in den Eingaben hält nach dem Ausschluss niemanden auf', () => {
    const v = new Versuch({ menschen: { 0: 'A', 1: 'B', 2: 'C' } });
    v.lauf(() => v.frame >= 50);
    const b = v.tn('B');
    b.pausiert = true;
    b.transport.sende('alle', eingabeNachricht(b.ls.tick + 18, 1, null));
    for (let i = 0; i < 60; i++) v.bild();
    b.transport.sende('alle', { art: 'eingaben', r: 'unsinn' as never });
    v.lauf();
    pruefeAusgeschlossen(v, 'Lücke');
  });

  it('kaputte Nachrichten eines Gastes werfen nicht und treffen nur ihn', () => {
    const falsch: unknown[] = [
      { art: 'pruefsumme', runde: 'x', tick: null, hash: {} },
      { art: 'aufgabe', tankId: 0, tick: 200 },
      { art: 'stand', stand: null },
      { art: 'eingaben' },
    ];
    for (const n of falsch) {
      const v = new Versuch({ menschen: { 0: 'A', 1: 'B', 2: 'C' } });
      v.lauf(() => v.frame >= 20);
      v.tn('B').transport.sende('alle', n as never);
      v.lauf();
      pruefeAusgeschlossen(v, JSON.stringify(n));
    }
  });

  it('unmögliche Eingaben schließen nur den Absender aus', () => {
    const faelle: [string, unknown][] = [
      ['fremder Panzer', { tankId: 0, move: 0, angle: 0, power: 10 }],
      ['Kraft zu groß', { tankId: 1, move: 0, angle: 0, power: 101 }],
      ['Winkel zu groß', { tankId: 1, move: 0, angle: 3600, power: 10 }],
      ['keine ganze Zahl', { tankId: 1, move: 0, angle: 10.5, power: 10 }],
      ['move zu groß', { tankId: 1, move: 2, angle: 0, power: 10 }],
      ['Item unbekannt', { tankId: 1, move: 0, angle: 0, power: 10, item: 99 }],
      ['Waffe unbekannt', { tankId: 1, move: 0, angle: 0, power: 10, weaponId: 999 }],
    ];
    for (const [name, input] of faelle) {
      const v = new Versuch({ menschen: { 0: 'A', 1: 'B', 2: 'C' } });
      v.lauf(() => v.frame >= 20);
      v.tn('B').transport.sende(
        'alle',
        eingabeNachricht(v.tn('B').ls.tick + 3, (input as Input).tankId, input as Input),
      );
      v.lauf();
      pruefeAusgeschlossen(v, name);
    }
  });

  it('Eingabe weit in der Zukunft, doppelt oder für einen Bot-Panzer: nur der Absender ist raus', () => {
    const senden = (tickPlus: number, tankId: number, doppelt = false): Versuch => {
      const v = new Versuch({ menschen: { 0: 'A', 1: 'B' } });
      v.lauf(() => v.frame >= 20);
      const b = v.tn('B');
      const input = { tankId, move: 0, angle: 0, power: 10 };
      b.transport.sende('alle', eingabeNachricht(b.ls.tick + tickPlus, tankId, input));
      if (doppelt)
        b.transport.sende(
          'alle',
          eingabeNachricht(b.ls.tick + tickPlus, tankId, { ...input, power: 20 }),
        );
      v.lauf();
      return v;
    };
    pruefeAusgeschlossen(senden(500, 1), 'Zukunft');
    pruefeAusgeschlossen(senden(4, 1, true), 'doppelt');
    pruefeAusgeschlossen(senden(4, 2), 'Bot-Panzer');
  });

  it('Waffe, die der Panzer nicht hat: ein Gast ist raus, die anderen rechnen gleich weiter', () => {
    const v = new Versuch({ menschen: { 0: 'A', 1: 'B', 2: 'C' } });
    for (const t of v.teilnehmer) {
      t.match.world.tank(1)!.unbegrenzt = false;
      t.match.world.tank(1)!.waffen = [];
    }
    v.tn('B').lenker.set(1, null);
    v.waffenWahl = 5;
    v.lauf();
    pruefeAusgeschlossen(v, 'Waffe');
  });

  it('Waffe, die der Panzer des Hosts nicht hat, bricht für alle ab', () => {
    const v = new Versuch({ menschen: { 0: 'A', 1: 'B' }, steuerung: 'skript' });
    for (const t of v.teilnehmer) {
      t.match.world.tank(0)!.unbegrenzt = false;
      t.match.world.tank(0)!.waffen = [];
    }
    v.waffenWahl = 5;
    v.lauf();
    expect(v.tn('A').ls.grund).toBe('eingabe');
    expect(v.tn('B').ls.grund).toBe('eingabe');
  });
  it('über 30 Sekunden getrennt: der Host lässt den Panzer aufgeben', () => {
    const v = new Versuch({ menschen: { 0: 'A', 1: 'B', 2: 'C' }, verzoegerung: 2 });
    v.lauf(() => v.frame >= 300);
    v.hub.trennen('B');
    v.tn('B').pausiert = true;
    const a = v.tn('A');
    const c = v.tn('C');
    for (let i = 0; i < GETRENNT_TAKTE - 5; i++) v.bild();
    expect(a.match.world.tank(1)!.hp).toBeGreaterThan(0);
    expect(a.ls.wartetAuf()).toEqual([1]);
    v.lauf(() => a.match.world.tank(1)!.hp === 0 && c.match.world.tank(1)!.hp === 0, 400);
    expect(a.match.world.tank(1)!.hp).toBe(0);
    expect(c.match.world.tank(1)!.hp).toBe(0);
    // der Rest spielt zu Ende
    v.teilnehmer.splice(v.teilnehmer.indexOf(v.tn('B')), 1);
    v.lauf();
    expect(a.ls.zustand).toBe('beendet');
    expect(c.ls.zustand).toBe('beendet');
    expect(c.match.hash()).toBe(a.match.hash());
    expect(nachspielen(a.aufnahme).hash()).toBe(a.match.hash());
  });

  it('unter 30 Sekunden getrennt: kommt er wieder, geht es normal weiter', () => {
    const v = new Versuch({ menschen: { 0: 'A', 1: 'B', 2: 'C' }, verzoegerung: 2 });
    v.lauf(() => v.frame >= 300);
    v.hub.trennen('B');
    for (let i = 0; i < 600; i++) v.bild();
    expect(v.tn('A').ls.zustand).toBe('wartet');
    v.hub.verbinden('B');
    v.lauf();
    pruefeAlleGleich(v);
    expect(v.tn('A').match.alive().length).toBeGreaterThan(0);
  });

  it('der Host fällt weg: die anderen brechen mit host-weg ab', () => {
    const v = new Versuch({ menschen: { 0: 'A', 1: 'B', 2: 'C' } });
    v.lauf(() => v.frame >= 100);
    v.hub.trennen('A');
    v.tn('A').pausiert = true;
    v.bild();
    for (const id of ['B', 'C']) {
      expect(v.tn(id).ls.zustand).toBe('abgebrochen');
      expect(v.tn(id).ls.grund).toBe('host-weg');
    }
  });

  it('freiwilliges Aufgeben: der Panzer ist bei allen zerstört', () => {
    const v = new Versuch({ menschen: { 0: 'A', 1: 'B' } });
    v.lauf(() => v.frame >= 200);
    v.tn('B').ls.aufgeben(1);
    v.lauf(() => v.tn('A').match.world.tank(1)!.hp === 0);
    v.lauf();
    for (const t of v.teilnehmer) expect(t.match.world.tank(1)!.hp, t.id).toBe(0);
    pruefeAlleGleich(v);
    expect(VERZOEGERUNG).toBe(10);
  });
});

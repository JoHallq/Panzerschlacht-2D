import { describe, expect, it } from 'vitest';
import {
  SchadenZahlen,
  ZAHL_BELEGT,
  ZAHL_DAUER,
  ZAHL_REIHEN,
  beobachte,
} from '../src/app/schadenZahlen';
import { Statistik } from '../src/app/statistik';
import { BotPlayer } from '../src/bot/bot';
import { loadMatch, saveMatch } from '../src/sim/save';
import { aufstellung } from '../src/sim/setup';
import { Match, TRAINING_SPIELER } from '../src/sim/turn';
import type { Input, TankSetup } from '../src/sim/world';
import { hatRundenlimit, istFfa, matchAus, standardEinstellungen } from '../src/ui/einstellungen';
import { creatorLayout } from '../src/render/creator';

function setups(n: number): TankSetup[] {
  return aufstellung(
    Array.from({ length: n }, (_, i) => i),
    'gemischt',
    11,
  ).map((s) => ({ ...s, hp: 200 }));
}

function training(n = 3): Match {
  return Match.create(11, setups(n), { modus: 'training', turnSeconds: 20 });
}

describe('Training gegen Dummys', () => {
  it('nur du bist dran, jeder Zug ist eine neue Runde, es endet nie', () => {
    const m = training(4);
    expect(m.current).toBe(TRAINING_SPIELER);
    expect(m.active).toEqual([TRAINING_SPIELER]);
    expect(m.turnMode).toBe('einzeln');
    expect(m.roundLimit).toBe(0);
    for (let zug = 2; zug <= 6; zug++) {
      // Zeit ablaufen lassen
      const turn = m.turn;
      for (let i = 0; i < 100000 && m.turn === turn; i++) m.step([]);
      expect(m.turn).toBe(zug);
      expect(m.round).toBe(zug);
      expect(m.active).toEqual([TRAINING_SPIELER]);
      expect(m.phase).toBe('plan');
    }
  });

  it('niemand verliert Leben, dein Schaden zählt', () => {
    const m = training(3);
    const w = m.world;
    w.hurt(w.tanks[1]!, 70, { shooter: 0 });
    w.hurt(w.tanks[2]!, 5000, { shooter: 0 });
    w.hurt(w.tanks[0]!, 40, { shooter: 0 });
    expect(w.tanks.map((t) => t.hp)).toEqual([200, 200, 200]);
    expect(w.modus.punkte[0]).toBe(5070);
  });

  it('alle Waffen unbegrenzt, auch wenn ein anderer Pool angegeben ist', () => {
    const m = Match.create(11, setups(2), { modus: 'training', waffen: 'eigen' });
    expect(m.waffen).toBe('alle');
    expect(m.world.tanks[0]!.unbegrenzt).toBe(true);
  });

  it('Game Creator: Training spielt ohne Limit, jeder Dummy für sich, mit allen Waffen', () => {
    const e = standardEinstellungen();
    e.spielart = 'training';
    e.rundenLimit = true;
    e.waffen = 'ganz';
    expect(istFfa(e)).toBe(true);
    expect(hatRundenlimit(e)).toBe(false);
    const m = matchAus(e, 3);
    expect(m.modus).toBe('training');
    expect(m.waffen).toBe('alle');
    expect(new Set(m.world.tanks.map((t) => t.team)).size).toBe(m.world.tanks.length);
    // feste Zeilen haben keine Pfeile, die Dummys keine Stufe
    const l = creatorLayout(e);
    const ids = l.knoepfe.map((k) => k.id);
    for (const feld of ['modus', 'zugsystem', 'rundenlimit', 'leben', 'waffen']) {
      expect(ids).not.toContain(`${feld}:+`);
    }
    expect(ids.some((id) => id.endsWith(':stufe:+'))).toBe(false);
    expect(l.bots[0]!.label).toMatch(/^DUMMY/);
    expect(l.info).not.toBeNull();
  });

  it('deterministisch, auch mit Speichern und Laden', { timeout: 60000 }, () => {
    const bot = new BotPlayer(0, 'mittel');
    const m = training(3);
    const eingaben: Input[][] = [];
    while (m.turn < 5 && eingaben.length < 100000) {
      const i = bot.input(m);
      const inputs = i ? [i] : [];
      eingaben.push(inputs.map((x) => ({ ...x })));
      m.step(inputs);
    }
    let n = training(3);
    eingaben.forEach((inputs, tick) => {
      if (tick === 600) n = loadMatch(JSON.parse(JSON.stringify(saveMatch(n))));
      n.step(inputs);
    });
    expect(n.hash()).toBe(m.hash());
  });
});

describe('Schadenszahlen', () => {
  it('jeder Treffer ist eine eigene Zahl, kurz hintereinander in freien Reihen', () => {
    const m = Match.create(11, setups(3));
    const z = new SchadenZahlen(m.world);
    const [a, b] = [m.world.tanks[1]!, m.world.tanks[2]!];
    z.damage({ shooter: 0 }, a, 10);
    m.world.tick += 5;
    z.damage({ shooter: 0 }, a, 5);
    z.damage({ shooter: 0 }, b, 7);
    expect(z.sichtbar().map((s) => [s.tankId, s.wert, s.reihe])).toEqual([
      [1, 10, 0],
      [1, 5, 1],
      [2, 7, 0],
    ]);
    // alle Reihen belegt: es geht reihum weiter, keine Zahl geht verloren
    for (let i = 0; i < ZAHL_REIHEN; i++) z.damage({ shooter: 0 }, a, 1);
    expect(z.sichtbar().filter((s) => s.tankId === 1)).toHaveLength(2 + ZAHL_REIHEN);
    // später ist Reihe 0 wieder frei
    m.world.tick += ZAHL_BELEGT;
    z.damage({ shooter: 0 }, a, 3);
    expect(z.sichtbar().at(-1)!.reihe).toBe(0);
    // nach ZAHL_DAUER verschwindet alles
    m.world.tick += ZAHL_DAUER;
    expect(z.sichtbar()).toHaveLength(0);
  });

  it('kein Eintrag ohne Verlust (z. B. Item Schild)', () => {
    const m = Match.create(11, setups(2));
    const zahlen = beobachte(m, new Statistik(m));
    m.world.tanks[1]!.schild = true;
    m.world.hurt(m.world.tanks[1]!, 50, { shooter: 0 });
    expect(zahlen.sichtbar()).toHaveLength(0);
    m.world.tanks[1]!.schild = false;
    m.world.hurt(m.world.tanks[1]!, 50, { shooter: 0 });
    expect(zahlen.sichtbar()[0]!.wert).toBe(50);
  });

  it('Statistik und Zahlen hören beide mit', () => {
    const m = Match.create(11, setups(2));
    const s = new Statistik(m);
    const zahlen = beobachte(m, s);
    m.world.hurt(m.world.tanks[1]!, 30, { shooter: 0 });
    expect(s.von(0).ausgeteilt).toBe(30);
    expect(zahlen.sichtbar()).toHaveLength(1);
  });
});

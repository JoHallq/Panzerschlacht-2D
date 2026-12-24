import { describe, expect, it } from 'vitest';
import { Statistik } from '../src/app/statistik';
import { BotPlayer } from '../src/bot/bot';
import {
  JUGGERNAUT_WAFFEN_FAKTOR,
  STANDARD_PUNKTE_RUNDEN,
  juggernautLeben,
} from '../src/sim/modus';
import { loadMatch, saveMatch } from '../src/sim/save';
import { aufstellung } from '../src/sim/setup';
import { Match, type MatchOptions } from '../src/sim/turn';
import type { TankSetup } from '../src/sim/world';

function setups(n: number, hp = 200): TankSetup[] {
  return aufstellung(
    Array.from({ length: n }, (_, i) => i),
    'gemischt',
    11,
  ).map((s) => ({ ...s, hp }));
}

function neu(n: number, options: MatchOptions, hp = 200): Match {
  return Match.create(11, setups(n, hp), { turnSeconds: 20, ...options });
}

/** Lässt Züge verfallen und gibt die Panzer in der Reihenfolge der Züge zurück. */
function zuege(m: Match, anzahl: number): number[] {
  const ids = [m.current];
  for (let i = 0; i < 400000 && ids.length < anzahl && m.phase !== 'over'; i++) {
    const turn = m.turn;
    m.step([]);
    if (m.turn !== turn) ids.push(m.current);
  }
  return ids;
}

describe('Punkte-Modus (2.12)', () => {
  it('Treffer bringen Punkte, die Leben sinken nicht', () => {
    const m = neu(3, { modus: 'punkte' });
    const w = m.world;
    w.hurt(w.tanks[1]!, 70, { shooter: 0 });
    expect(w.tanks[1]!.hp).toBe(200);
    expect(w.modus.punkte).toEqual([70, 0, 0]);
    // Selbstbeschuss und Wrack-Explosionen bringen nichts
    w.hurt(w.tanks[0]!, 50, { shooter: 0 });
    w.hurt(w.tanks[2]!, 30, { wreck: 1 });
    expect(w.modus.punkte).toEqual([70, 0, 0]);
    // auch riesiger Schaden: niemand geht kaputt
    w.hurt(w.tanks[2]!, 5000, { shooter: 1 });
    expect(w.tanks[2]!.hp).toBe(200);
    expect(w.modus.punkte[1]).toBe(5000);
  });

  it('kein Punkt für Schaden am eigenen Team', () => {
    const s = setups(4).map((x, i) => ({ ...x, team: i % 2 }));
    const m = Match.create(5, s, { modus: 'punkte' });
    m.world.hurt(m.world.tanks[2]!, 40, { shooter: 0 });
    m.world.hurt(m.world.tanks[1]!, 25, { shooter: 0 });
    expect(m.world.modus.punkte[0]).toBe(25);
  });

  it('ohne Rundenlimit gilt ein Standardlimit; danach gewinnt, wer die meisten Punkte hat', () => {
    const m = neu(3, { modus: 'punkte' });
    expect(m.roundLimit).toBe(STANDARD_PUNKTE_RUNDEN);
    const k = neu(3, { modus: 'punkte', roundLimit: 3 });
    k.world.hurt(k.world.tanks[2]!, 10, { shooter: 1 });
    k.world.hurt(k.world.tanks[0]!, 30, { shooter: 1 });
    k.world.hurt(k.world.tanks[1]!, 20, { shooter: 2 });
    for (let i = 0; i < 200000 && k.phase !== 'over'; i++) k.step([]);
    expect(k.phase).toBe('over');
    expect(k.round).toBe(3);
    expect(k.winner).toBe(1);
    expect(k.world.tanks.every((t) => t.hp === 200)).toBe(true);
  });

  it('Gleichstand ergibt Unentschieden; Teams zählen ihre Punkte zusammen', () => {
    const k = neu(3, { modus: 'punkte', roundLimit: 3 });
    for (let i = 0; i < 200000 && k.phase !== 'over'; i++) k.step([]);
    expect(k.winner).toBe(-1);
    const s = setups(4).map((x, i) => ({ ...x, team: i % 2 }));
    const t = Match.create(5, s, { modus: 'punkte', roundLimit: 3, turnSeconds: 20 });
    t.world.hurt(t.world.tanks[1]!, 20, { shooter: 0 });
    t.world.hurt(t.world.tanks[0]!, 15, { shooter: 1 });
    t.world.hurt(t.world.tanks[2]!, 10, { shooter: 1 });
    for (let i = 0; i < 400000 && t.phase !== 'over'; i++) t.step([]);
    expect(t.winner).toBe(1);
  });

  it('Statistik: Platzierung nach Punkten', () => {
    const m = neu(3, { modus: 'punkte' });
    const st = new Statistik(m);
    m.world.hurt(m.world.tanks[2]!, 40, { shooter: 1 });
    m.world.hurt(m.world.tanks[0]!, 10, { shooter: 2 });
    expect(st.platzierung()).toEqual([1, 2, 0]);
    expect(st.von(1).ausgeteilt).toBe(40);
  });
});

describe('Juggernaut (2.12)', () => {
  it('Leben: Leben × Gegner × 0,75', () => {
    expect(juggernautLeben(200, 4)).toBe(600);
    expect(juggernautLeben(200, 1)).toBe(150);
    expect(juggernautLeben(400, 7)).toBe(2100);
    const m = neu(5, { modus: 'juggernaut' });
    const jug = m.world.modus.juggernaut;
    for (const t of m.world.tanks) {
      expect(t.hp).toBe(t.id === jug ? 600 : 200);
      expect(t.maxHp).toBe(t.hp);
    }
    expect(m.ffa).toBe(true);
    expect(m.turnMode).toBe('einzeln');
    expect(m.waffenFaktor(jug)).toBe(JUGGERNAUT_WAFFEN_FAKTOR);
    expect(m.waffenFaktor((jug + 1) % 5)).toBe(1);
    expect(m.current).not.toBe(jug);
  });

  it('Zugreihenfolge: nach jedem zweiten Jäger-Zug der Juggernaut', () => {
    const m = neu(4, { modus: 'juggernaut' });
    const jug = m.world.modus.juggernaut;
    const ids = zuege(m, 13);
    ids.forEach((id, i) => {
      expect(id === jug, `Zug ${i + 1}`).toBe(i % 3 === 2);
    });
    // Jäger reihum nach id
    const jaeger = [0, 1, 2, 3].filter((id) => id !== jug);
    const gezogen = ids.filter((id) => id !== jug);
    const start = jaeger.indexOf(gezogen[0]!);
    gezogen.forEach((id, i) => expect(id).toBe(jaeger[(start + i) % 3]));
    expect(m.round).toBe(Math.ceil(ids.filter((id) => id !== jug).length / 3));
  });

  it('Schaden zählt als Punkte, der des Juggernauts doppelt, unter Jägern nichts', () => {
    const m = neu(3, { modus: 'juggernaut' });
    const w = m.world;
    const jug = w.modus.juggernaut;
    const [a, b] = w.tanks.filter((t) => t.id !== jug) as [
      (typeof w.tanks)[0],
      (typeof w.tanks)[0],
    ];
    w.hurt(a, 30, { shooter: jug });
    w.hurt(jug === 0 ? w.tanks[1]! : w.tanks[0]!, 0, { shooter: jug });
    w.hurt(w.tank(jug)!, 40, { shooter: a.id });
    w.hurt(b, 25, { shooter: a.id });
    expect(w.modus.punkte[jug]).toBe(60);
    expect(w.modus.punkte[a.id]).toBe(40);
    expect(w.modus.punkte[b.id]).toBe(0);
    expect(a.hp).toBe(170);
  });

  it('wer den letzten Treffer gibt, wird Juggernaut mit vollen Leben', () => {
    const m = neu(4, { modus: 'juggernaut' });
    const w = m.world;
    const alt = w.modus.juggernaut;
    const jaeger = w.tanks.filter((t) => t.id !== alt);
    w.tank(alt)!.hp = 20;
    w.hurt(jaeger[0]!, 50, { shooter: alt });
    w.hurt(w.tank(alt)!, 20, { shooter: jaeger[1]!.id });
    w.hurt(w.tank(alt)!, 20, { shooter: jaeger[2]!.id });
    expect(w.tank(alt)!.hp).toBe(0);
    // Zerstörten Jäger gleich mit: steht ebenfalls wieder auf
    jaeger[2]!.hp = 0;
    for (let i = 0; i < 100000 && w.modus.juggernaut === alt; i++) m.step([]);
    expect(w.modus.juggernaut).toBe(jaeger[1]!.id);
    for (const t of w.tanks) {
      if (t.id !== jaeger[0]!.id) expect(t.hp).toBe(t.id === jaeger[1]!.id ? 450 : 200);
      expect(t.exploded).toBe(false);
    }
    expect(m.waffenFaktor(jaeger[1]!.id)).toBe(JUGGERNAUT_WAFFEN_FAKTOR);
    expect(m.waffenFaktor(alt)).toBe(1);
    expect(m.phase).not.toBe('over');
    // Gegner ist nur noch der neue Juggernaut; unter Jägern gibt es keine Feinde
    expect(w.feinde(w.tank(alt)!, w.tank(jaeger[0]!.id)!)).toBe(false);
    expect(w.feinde(w.tank(alt)!, w.tank(jaeger[1]!.id)!)).toBe(true);
    expect(w.feinde(w.tank(alt)!, w.tank(alt)!)).toBe(false);
  });

  it(
    'nach dem Rundenlimit gewinnt, wer die meisten Punkte hat; Bots spielen es zu Ende',
    { timeout: 60000 },
    () => {
      const m = neu(3, { modus: 'juggernaut', roundLimit: 2 });
      const bots = m.world.tanks.map((t) => new BotPlayer(t.id, 'mittel'));
      for (let i = 0; i < 400000 && m.phase !== 'over'; i++) {
        m.step(bots.map((b) => b.input(m)).filter((x) => x !== null));
      }
      expect(m.phase).toBe('over');
      expect(m.round).toBe(2);
      const p = m.world.modus.punkte;
      const best = Math.max(...p);
      expect(m.winner).toBe(p.filter((x) => x === best).length === 1 ? p.indexOf(best) : -1);
    },
  );

  it('Speichern und Laden behält Punkte, Juggernaut und Zugzähler', () => {
    const m = neu(4, { modus: 'juggernaut' });
    zuege(m, 3);
    m.world.hurt(m.world.tank(m.world.modus.juggernaut)!, 33, { shooter: m.current });
    const kopie = loadMatch(JSON.parse(JSON.stringify(saveMatch(m))));
    expect(kopie.hash()).toBe(m.hash());
    expect(kopie.modus).toBe('juggernaut');
    expect(kopie.world.modus).toEqual(m.world.modus);
    expect(saveMatch(kopie)).toEqual(saveMatch(m));
    expect(zuege(kopie, 6)).toEqual(zuege(m, 6));
  });

  it('Punkte gehören zur Prüfsumme', () => {
    const a = neu(3, { modus: 'punkte' });
    const b = neu(3, { modus: 'punkte' });
    expect(a.hash()).toBe(b.hash());
    a.world.hurt(a.world.tanks[1]!, 1, { shooter: 0 });
    expect(a.hash()).not.toBe(b.hash());
  });
});

import { describe, expect, it } from 'vitest';
import { BotPlayer } from '../src/bot/bot';
import { BOSS_SCHILD_ZUEGE, BOSS_WUT_SCHADEN_PROZENT, bossNachZug } from '../src/sim/boss';
import type { BossArt, BossEreignis, BossSetup } from '../src/sim/bossTypen';
import { SAVE_VERSION, loadMatch, saveMatch } from '../src/sim/save';
import { createTank } from '../src/sim/tank';
import { Match } from '../src/sim/turn';
import { Rng } from '../src/sim/rng';
import { World, type Input, type TankSetup } from '../src/sim/world';
import { eben } from './paket4-hilfe';

/** Panzer 0 normal, Panzer 1 Boss; ebener Boden, kein Wind. */
function aufbau(art: BossArt, schild = 100, leben = 300): TankSetup[] {
  const boss: BossSetup = { art, leben, schild };
  return [
    { team: 0, col: 300 },
    { team: 1, col: 700, boss },
  ];
}

function match(art: BossArt, schild = 100, leben = 300, seed = 5): Match {
  const m = Match.create(seed, aufbau(art, schild, leben), { windMax: 0 });
  for (const t of m.world.tanks) t.armor = 0;
  return m;
}

/** Welt ohne Match, nur für Schadens-Tests. */
function welt(art: BossArt, schild = 100, leben = 300): World {
  const terrain = eben();
  const boss: BossSetup = { art, leben, schild };
  const w = new World(
    1,
    terrain,
    [
      createTank(0, 0, 300, terrain),
      createTank(1, 1, 700, terrain, undefined, undefined, undefined, boss),
    ],
    new Rng(3),
  );
  for (const t of w.tanks) t.armor = 0;
  return w;
}

function ereignisse(w: World): BossEreignis[] {
  const liste: BossEreignis[] = [];
  w.observer = { boss: (_id, e) => liste.push(e) };
  return liste;
}

/** Lässt Züge ohne Schuss verstreichen, bis Panzer id einen neuen Zug beginnt. */
function bisZug(m: Match, id: number, max = 200000): void {
  const turn = m.turn;
  for (let i = 0; i < max && !(m.phase === 'plan' && m.current === id && m.turn !== turn); i++) {
    m.step();
  }
  expect(m.phase === 'plan' && m.current === id).toBe(true);
}

/** Lässt den laufenden Zug verstreichen und gibt die Zugfolge (Panzer, Runde) der nächsten n Züge zurück. */
function folge(m: Match, n: number): [number, number][] {
  const aus: [number, number][] = [];
  let turn = m.turn;
  for (let i = 0; i < 400000 && aus.length < n; i++) {
    m.step();
    if (m.phase === 'plan' && m.turn !== turn) {
      turn = m.turn;
      aus.push([m.current, m.round]);
    }
  }
  return aus;
}

describe('Boss: Aufbau', () => {
  it('Leben und Zustand aus dem Setup; normale Panzer haben kein boss-Feld', () => {
    const w = welt('koloss', 120, 450);
    const b = w.tanks[1]!;
    expect(b.hp).toBe(450);
    expect(b.maxHp).toBe(450);
    expect(b.boss).toEqual({
      art: 'koloss',
      schild: 120,
      schildMax: 120,
      schildIn: 0,
      zurueck: false,
      wut: false,
      zusatzzug: false,
    });
    expect('boss' in w.tanks[0]!).toBe(false);
  });
});

describe('Boss: Schild', () => {
  it('fängt den Schaden, Leben und Rüstung bleiben; der Verlust zählt den Schild', () => {
    const w = welt('koloss');
    const b = w.tanks[1]!;
    b.armor = 30;
    const ev = ereignisse(w);
    const verluste: number[] = [];
    w.observer!.damage = (_c, _t, loss) => verluste.push(loss);
    w.hurt(b, 60, { shooter: 0 });
    expect(b.boss!.schild).toBe(40);
    expect(b.hp).toBe(300);
    expect(b.armor).toBe(30);
    expect(verluste).toEqual([60]);
    expect(ev).toEqual(['schildTreffer']);
  });

  it('Überschuss verfällt; geknackt: schildIn läuft', () => {
    const w = welt('koloss');
    const b = w.tanks[1]!;
    const ev = ereignisse(w);
    const verluste: number[] = [];
    w.observer!.damage = (_c, _t, loss) => verluste.push(loss);
    w.hurt(b, 160, { shooter: 0 });
    expect(b.boss!.schild).toBe(0);
    expect(b.hp).toBe(300);
    expect(verluste).toEqual([100]);
    expect(b.boss!.schildIn).toBe(BOSS_SCHILD_ZUEGE);
    expect(ev).toEqual(['schildTreffer', 'schildWeg']);
    // danach trifft es die Leben
    w.hurt(b, 50, { shooter: 0 });
    expect(b.hp).toBe(250);
  });

  it('Eigen- und Teamschaden prallt ab, der Schild eines Gegner-Wracks zählt', () => {
    const w = welt('koloss');
    const b = w.tanks[1]!;
    w.hurt(b, 40, { shooter: 1 });
    expect(b.boss!.schild).toBe(100);
    expect(b.hp).toBe(300);
    w.hurt(b, 40, { wreck: 1 });
    expect(b.boss!.schild).toBe(100);
    w.hurt(b, 40, { wreck: 0 });
    expect(b.boss!.schild).toBe(60);
  });

  it('kommt nach 3 eigenen Zügen mit halbem Schild zurück, aber nur einmal', () => {
    const m = match('koloss');
    const b = m.world.tanks[1]!;
    const ev = ereignisse(m.world);
    bisZug(m, 0);
    m.world.hurt(b, 500, { shooter: 0 });
    expect(b.boss!.schildIn).toBe(3);
    // drei eigene Züge ohne Schild
    for (let i = 0; i < 3; i++) {
      bisZug(m, 1);
      expect(b.boss!.schild).toBe(0);
    }
    bisZug(m, 1);
    expect(b.boss!.schild).toBe(50);
    expect(b.boss!.schildIn).toBe(0);
    expect(b.boss!.zurueck).toBe(true);
    expect(ev.filter((e) => e === 'schildDa')).toHaveLength(1);
    // zweites Mal geknackt: kommt nicht noch einmal
    m.world.hurt(b, 500, { shooter: 0 });
    expect(b.boss!.schild).toBe(0);
    expect(b.boss!.schildIn).toBe(0);
    for (let i = 0; i < 4; i++) bisZug(m, 1);
    expect(b.boss!.schild).toBe(0);
    expect(ev.filter((e) => e === 'schildDa')).toHaveLength(1);
  });

  it('Item Schild und Punkte-Modus bleiben unberührt', () => {
    const w = welt('koloss');
    const b = w.tanks[1]!;
    b.schild = true;
    w.hurt(b, 50, { shooter: 0 });
    expect(b.boss!.schild).toBe(100);
  });
});

describe('Boss: Frost', () => {
  it('ein Treffer vereist das Ziel; im nächsten eigenen Zug halber Treibstoff, genau einmal', () => {
    const m = match('frost', 0);
    const w = m.world;
    const ev: [BossEreignis, number | undefined][] = [];
    w.observer = { boss: (_i, e, z) => ev.push([e, z?.id]) };
    bisZug(m, 1);
    w.hurt(w.tanks[0]!, 20, { shooter: 1 });
    expect(w.tanks[0]!.frost).toBe(true);
    expect(ev).toEqual([['frost', 0]]);
    w.hurt(w.tanks[0]!, 20, { shooter: 1 }); // schon vereist: kein zweites Ereignis
    expect(ev).toHaveLength(1);
    bisZug(m, 0);
    expect(w.tanks[0]!.fuel).toBe(w.tanks[0]!.fuelMax / 2);
    expect(w.tanks[0]!.frost).toBeUndefined();
    bisZug(m, 1);
    bisZug(m, 0);
    expect(w.tanks[0]!.fuel).toBe(w.tanks[0]!.fuelMax);
  });

  it('kein Schaden, kein Frost; Selbsttreffer und fremde Waffen vereisen nicht', () => {
    const w = welt('frost', 0);
    w.hurt(w.tanks[0]!, 20, { shooter: 0 });
    expect(w.tanks[0]!.frost).toBeUndefined();
    w.tanks[0]!.schild = true;
    w.hurt(w.tanks[0]!, 20, { shooter: 1 });
    expect(w.tanks[0]!.frost).toBeUndefined();
  });
});

describe('Boss: Wut und Zusatzzug', () => {
  it('unter 50 % Leben einmalig Wut, dann 25 % mehr Schaden', () => {
    const w = welt('lava', 0, 200);
    const b = w.tanks[1]!;
    const ev = ereignisse(w);
    w.hurt(b, 100, { shooter: 0 }); // genau 50 % ist noch keine Wut
    expect(b.boss!.wut).toBe(false);
    w.hurt(b, 1, { shooter: 0 });
    expect(b.boss!.wut).toBe(true);
    w.hurt(b, 10, { shooter: 0 });
    expect(ev.filter((e) => e === 'wut')).toHaveLength(1);
    const vorher = w.tanks[0]!.hp;
    w.hurt(w.tanks[0]!, 40, { shooter: 1 });
    expect(vorher - w.tanks[0]!.hp).toBe((40 * BOSS_WUT_SCHADEN_PROZENT) / 100);
    // Selbstschaden bleibt unverändert
    const hp = b.hp;
    w.hurt(b, 4, { shooter: 1 });
    expect(hp - b.hp).toBe(4);
  });

  it('genau ein Zusatzzug nach jedem eigenen Zug; Runden und Reihenfolge bleiben', () => {
    const wut = match('lava', 0, 200);
    const ruhig = match('lava', 0, 200);
    bisZug(wut, 1);
    bisZug(ruhig, 1);
    wut.world.tanks[1]!.hp = 50;
    wut.world.hurt(wut.world.tanks[1]!, 1, { shooter: 0 });
    expect(wut.world.tanks[1]!.boss!.wut).toBe(true);
    const a = folge(wut, 9);
    const b = folge(ruhig, 6);
    expect(a.map((x) => x[0]).slice(0, 6)).toEqual([1, 0, 1, 1, 0, 1]);
    // nie zwei Zusatzzüge hintereinander: nach jedem Boss-Zug kommt höchstens einer
    for (let i = 2; i < a.length; i++) {
      expect(a[i - 2]![0] === 1 && a[i - 1]![0] === 1 && a[i]![0] === 1).toBe(false);
    }
    expect(a.slice(0, 3).map((x) => x[0])).toEqual([1, 0, 1]); // Zusatzzug des laufenden Zugs steht vorn
    // ohne die Zusatzzüge dieselbe Folge samt Rundenzählung
    const ohne = a.filter((x, i) => !(x[0] === 1 && (i === 0 || a[i - 1]![0] === 1)));
    expect(ohne.slice(0, 5)).toEqual(b.slice(0, 5));
  });

  it('Zusatzzug-Merker: gesetzt im Zusatzzug, danach wieder frei', () => {
    const m = match('lava', 0, 200);
    bisZug(m, 1);
    const b = m.world.tanks[1]!;
    b.hp = 50;
    m.world.hurt(b, 1, { shooter: 0 });
    const turn = m.turn;
    bisZug(m, 1); // Zusatzzug
    expect(m.turn).toBe(turn + 1);
    expect(b.boss!.zusatzzug).toBe(true);
    bisZug(m, 0);
    expect(b.boss!.zusatzzug).toBe(false);
  });

  it('Ende mitten im Zusatzzug: Gegner fällt, Match endet sauber', () => {
    const m = match('lava', 0, 200);
    bisZug(m, 1);
    const b = m.world.tanks[1]!;
    b.hp = 50;
    m.world.hurt(b, 1, { shooter: 0 });
    bisZug(m, 1); // Zusatzzug
    // der Gegner ist fast tot; ein Schuss des Bosses mitten in ihn
    const p = m.world.tanks[0]!;
    p.hp = 1;
    m.step([{ tankId: 1, move: 0, angle: 900, power: 40, confirm: true }]);
    m.world.hurt(p, 5, { shooter: 1 }); // der Schuss ist unterwegs, der Gegner fällt
    expect(p.hp).toBe(0);
    for (let i = 0; i < 5000 && m.phase !== 'over'; i++) m.step();
    expect(m.phase).toBe('over');
    expect(b.boss!.zusatzzug).toBe(false);
  });

  it('Ende, wenn der Boss im Zusatzzug selbst fällt', () => {
    const m = match('lava', 0, 200);
    bisZug(m, 1);
    const b = m.world.tanks[1]!;
    b.hp = 50;
    m.world.hurt(b, 1, { shooter: 0 });
    bisZug(m, 1);
    b.hp = 0;
    for (let i = 0; i < 5000 && m.phase !== 'over'; i++) m.step();
    expect(m.phase).toBe('over');
    expect(m.winner).toBe(0);
    expect(b.boss!.zusatzzug).toBe(false);
  });

  it('gleichzeitig: kein Zusatzzug, kein Absturz', () => {
    const m = Match.create(5, aufbau('lava', 0, 200), { windMax: 0, turnMode: 'gleichzeitig' });
    const b = m.world.tanks[1]!;
    b.hp = 50;
    m.world.hurt(b, 1, { shooter: 0 });
    const zuege = folge(m, 4);
    expect(zuege).toHaveLength(4);
    expect(b.boss!.zusatzzug).toBe(false);
    expect(bossNachZug(m.world, [1], true, false)).toBeNull();
  });
});

describe('Boss: Determinismus, Speicherstand, Bots', { timeout: 60000 }, () => {
  /** Bot gegen Boss mit festen Bots; liefert die Prüfsummen und die Ereignisse. */
  function lauf(art: BossArt, ticks: number): { hashes: number[]; ev: BossEreignis[]; m: Match } {
    const m = Match.create(31337, aufbau(art, 60, 150), { windMax: 10 });
    const ev = ereignisse(m.world);
    const spieler = [new BotPlayer(0, 'schwer'), new BotPlayer(1, 'mittel')];
    const hashes: number[] = [];
    for (let i = 0; i < ticks && m.phase !== 'over'; i++) {
      m.step(spieler.map((b) => b.input(m)).filter((x): x is Input => x !== null));
      if (i % 500 === 0) hashes.push(m.hash());
    }
    return { hashes, ev, m };
  }

  it.each(['koloss', 'frost', 'lava'] as const)(
    'Bot gegen Boss (%s) läuft bis zum Ende, trifft den Schild und ist reproduzierbar',
    (art) => {
      const a = lauf(art, 400000);
      expect(a.m.phase).toBe('over');
      expect(a.ev).toContain('schildTreffer');
      const b = lauf(art, 400000);
      expect(b.hashes).toEqual(a.hashes);
    },
    60000,
  );

  it('Speichern und Laden mitten im Boss-Kampf ergibt dieselbe Prüfsumme', () => {
    expect(SAVE_VERSION).toBeGreaterThanOrEqual(11);
    const m = Match.create(31337, aufbau('lava', 40, 120), { windMax: 10 });
    let m2: Match | null = null;
    const spieler = [new BotPlayer(0, 'schwer'), new BotPlayer(1, 'mittel')];
    let geladen = 0;
    for (let i = 0; i < 400000 && m.phase !== 'over'; i++) {
      // gespeichert wird, sobald der Schild geknackt ist (Zustand mit schildIn und mitten im Zug)
      const b = m.world.tanks[1]!;
      if (!m2 && b.boss!.schildIn > 0 && m.phase === 'plan' && m.world.shotsFired > 2) {
        m2 = loadMatch(JSON.parse(JSON.stringify(saveMatch(m))));
        geladen = i;
        expect(m2.hash()).toBe(m.hash());
      }
      const eingaben = spieler.map((p) => p.input(m)).filter((x): x is Input => x !== null);
      m.step(eingaben);
      if (m2) {
        m2.step(eingaben);
        if ((i - geladen) % 60 === 0) expect(m2.hash(), `Tick ${i}`).toBe(m.hash());
        if (i > geladen + 4000) break;
      }
    }
    expect(m2).not.toBeNull();
  }, 60000);

  it('Match ohne Boss: Prüfsummen und Zufall bleiben gleich', () => {
    const m = Match.create(
      31337,
      [
        { team: 0, col: 130 },
        { team: 1, col: 1470 },
      ],
      { windMax: 10 },
    );
    const spieler = [new BotPlayer(0, 'schwer'), new BotPlayer(1, 'mittel')];
    const aus: number[] = [];
    for (let i = 0; i < 6000; i++) {
      m.step(spieler.map((b) => b.input(m)).filter((x): x is Input => x !== null));
      if (i % 1500 === 0) aus.push(m.hash());
    }
    aus.push(m.hash(), m.world.rng.getState());
    // neu gemessen, seit Radien, Bot-Zielfehler und Fels geändert sind (Protokoll 14)
    expect(aus).toEqual([2748971251, 2793804035, 1173054203, 1996470351, 707234767, 3939921850]);
  });

  it('ein alter Spielstand (Version 10) lässt sich laden', () => {
    const m = Match.create(
      7,
      [
        { team: 0, col: 200 },
        { team: 1, col: 900 },
      ],
      {},
    );
    const stand = JSON.parse(JSON.stringify(saveMatch(m)));
    stand.version = 10;
    expect(loadMatch(stand).hash()).toBe(m.hash());
  });
});

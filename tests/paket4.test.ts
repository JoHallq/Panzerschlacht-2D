import { describe, expect, it } from 'vitest';
import { evaluateShot } from '../src/bot/bewertung';
import { weapon, waffeNamens } from '../src/sim/weapons';
import { DIRT } from '../src/sim/terrain';
import { BODEN, eben, rauheit, schuss, welt } from './paket4-hilfe';

const GEGNER = { col: 1010, team: 1 };
const FERN = { col: 1500, team: 1 };
const ICH = { col: 200, team: 0 };

function maskeGleich(a: Uint8Array, b: Uint8Array): boolean {
  return a.length === b.length && a.every((v, i) => v === b[i]);
}

describe('Paket 4: Daten', () => {
  it('18 Stufen in 7 Familien, Stufen aufsteigend, Namen eindeutig', () => {
    const namen = [
      'Funke',
      'Lagerfeuer',
      'Fegefeuer',
      'Horizont',
      'Kehrbesen',
      'Gänseblümchen',
      'Blumenstrauß',
      'Rüttelplatte',
      'Großes Rütteln',
      'Blindschleiche',
      'Würgeschlange',
      'Königskobra',
      'Reißverschluss',
      'Doppelzipp',
      'Zipperlein-Quartett',
      'Garle',
      'Fischtonne',
      'Schmiedholdt',
    ];
    const ws = namen.map(waffeNamens);
    expect(new Set(ws.map((w) => w.familie)).size).toBe(7);
    for (const f of new Set(ws.map((w) => w.familie))) {
      const stufen = ws.filter((w) => w.familie === f).map((w) => w.stufe);
      expect(stufen).toEqual(stufen.map((_, i) => i + 1));
    }
  });
});

describe('Funke (Flammen)', () => {
  const FLAMMEN: [string, number, number, number][] = [
    // Name, Schaden je Flamme, Flammen, Brennen
    ['Funke', 1, 12, 3],
    ['Lagerfeuer', 2, 15, 2],
    ['Fegefeuer', 2, 15, 3],
  ];
  for (const [name, schaden, anzahl, brennen] of FLAMMEN) {
    it(`${name}: brennt ${brennen}× nacheinander, ohne Explosion und ohne Geländeschaden`, () => {
      const w = welt([ICH, GEGNER]);
      const vorher = w.terrain.mask.slice();
      const l = schuss(w, name, 1010);
      expect(l.explosionen.length).toBe(0);
      expect(maskeGleich(w.terrain.mask, vorher)).toBe(true);
      expect(l.trefferTicks.length).toBe(brennen);
      // gleiche Flammen bei jedem Brennen: der Verlust ist ein Vielfaches
      expect(l.verlust % (schaden * brennen)).toBe(0);
      expect(l.verlust).toBeGreaterThan(0);
      expect(l.verlust).toBeLessThanOrEqual(schaden * anzahl * brennen);
      // das Brennen dauert eine Weile: der Zug endet erst danach
      expect(l.ticks).toBeGreaterThanOrEqual(
        (brennen - 1) * Number(weapon(waffeNamens(name).id).bausteine![0]!.takt),
      );
    });
  }

  it('ohne Panzer in der Nähe gibt es keinen Schaden, der Schütze wird nicht verschont', () => {
    const w = welt([ICH, FERN]);
    expect(schuss(w, 'Funke', 700).verlust).toBe(0);
    const w2 = welt([{ col: 1000, team: 0 }, FERN]);
    const hp = w2.tanks[0]!.hp;
    // Panzer 0 steht auf dem Einschlag
    schuss(w2, 'Lagerfeuer', 1000);
    expect(w2.tanks[0]!.hp).toBeLessThan(hp);
  });
});

describe('Horizont (waagerechte Wirkung)', () => {
  it('Horizont: 5 Explosionen je Seite, graben eine waagerechte Rinne, höchstens 40 auf ein Ziel', () => {
    const w = welt([ICH, FERN]);
    const l = schuss(w, 'Horizont', 800);
    expect(l.explosionen.length).toBe(10);
    expect(l.explosionen.filter((e) => e.x < 800).length).toBe(5);
    expect(new Set(l.explosionen.map((e) => e.y)).size).toBe(1);
    expect(w.terrain.isSolid(800 + 70, BODEN + 2)).toBe(false);
    expect(w.terrain.isSolid(800 - 70, BODEN + 2)).toBe(false);

    const w2 = welt([ICH, { col: 842, team: 1 }]);
    const l2 = schuss(w2, 'Horizont', 800);
    expect(l2.verlust % 10).toBe(0);
    expect(l2.verlust).toBeGreaterThanOrEqual(20);
    expect(l2.verlust).toBeLessThanOrEqual(40);
  });

  it('Kehrbesen: zwei Strahlen links und rechts, durch das Gelände, ohne Reichweite', () => {
    const t = eben();
    // eine Erdwand zwischen Einschlag und Gegner
    for (let x = 880; x < 900; x++)
      for (let y = BODEN - 100; y < BODEN; y++) t.mask[y * 1600 + x] = DIRT;
    const w = welt(
      [
        { col: 100, team: 0 },
        { col: 1100, team: 1 },
      ],
      t,
    );
    const wand = w.terrain.mask.slice();
    const l = schuss(w, 'Kehrbesen', 800);
    // der rechte Strahl trifft den Gegner (30), der linke den Schützen
    expect(l.verlust).toBe(30);
    expect(l.explosionen.length).toBe(2);
    expect(w.tanks[0]!.hp).toBe(w.tanks[0]!.maxHp - 30);
    expect(maskeGleich(w.terrain.mask, wand)).toBe(true);
  });

  it('Kehrbesen: jeder Strahl trifft alle Panzer auf seiner Höhe, jeden einmal; ein Schild hält ihn auf', () => {
    const reihe = [
      { col: 100, team: 0 },
      { col: 1000, team: 1 },
      { col: 1100, team: 2 },
      { col: 1130, team: 3 },
      { col: 1300, team: 4 },
    ];
    const w = welt(reihe);
    schuss(w, 'Kehrbesen', 800);
    expect(w.tanks.map((t) => t.maxHp - t.hp)).toEqual([30, 30, 30, 30, 30]);
    const s = welt(reihe);
    s.tanks[2]!.schild = true;
    schuss(s, 'Kehrbesen', 800);
    expect(s.tanks.map((t) => t.maxHp - t.hp)).toEqual([30, 30, 0, 0, 0]);
  });

  it('Kehrbesen: ein Volltreffer verfehlt diesen Panzer, die Strahlen treffen die anderen', () => {
    const w = welt([ICH, { col: 1000, team: 1 }, { col: 1200, team: 2 }]);
    schuss(w, 'Kehrbesen', 1000);
    expect(w.tanks[1]!.hp).toBe(w.tanks[1]!.maxHp);
    expect(w.tanks[2]!.maxHp - w.tanks[2]!.hp).toBe(30);
  });

  it('Kehrbesen: ohne Ziele fliegen die Strahlen aus der Karte und der Zug endet', () => {
    const t = eben();
    // beide Panzer stehen auf hohen Plateaus, die Strahlen fliegen darunter durch
    for (const [x0, x1] of [
      [60, 140],
      [1460, 1540],
    ]) {
      for (let x = x0!; x < x1!; x++)
        for (let y = BODEN - 80; y < BODEN; y++) t.mask[y * 1600 + x] = DIRT;
    }
    const w = welt(
      [
        { col: 100, team: 1 },
        { col: 1500, team: 1 },
      ],
      t,
    );
    const l = schuss(w, 'Kehrbesen', 800);
    expect(l.explosionen.length).toBe(0);
    expect(l.verlust).toBe(0);
  });
});

describe('Gänseblümchen (Explosionen im Kreis)', () => {
  it('Gänseblümchen: 8 Explosionen im Kreis, auf den Gegner gezielt trifft es mehrfach', () => {
    const w = welt([ICH, FERN]);
    const l = schuss(w, 'Gänseblümchen', 800);
    expect(l.explosionen.length).toBe(8);
    expect(l.explosionen.every((e) => e.r === 26)).toBe(true);
    const mx = Math.round(l.explosionen.reduce((s, e) => s + e.x, 0) / 8);
    expect(Math.abs(mx - 800)).toBeLessThanOrEqual(1);
    expect(l.verlust).toBe(0);

    const w2 = welt([ICH, { col: 1000, team: 1 }]);
    const l2 = schuss(w2, 'Gänseblümchen', 1000);
    expect(l2.verlust % 15).toBe(0);
    expect(l2.verlust).toBeGreaterThanOrEqual(45);
  });

  it('Blumenstrauß: erst ein kleiner Kreis, danach ein größerer zweiter', () => {
    const w = welt([ICH, FERN]);
    const l = schuss(w, 'Blumenstrauß', 800);
    expect(l.explosionen.length).toBe(16);
    const klein = l.explosionen.filter((e) => e.r === 13);
    const gross = l.explosionen.filter((e) => e.r === 33);
    expect(klein.length).toBe(8);
    expect(gross.length).toBe(8);
    const reichweite = (es: typeof klein): number =>
      Math.max(...es.map((e) => Math.abs(e.x - 800)));
    expect(reichweite(gross)).toBeGreaterThan(reichweite(klein));
    expect(l.explosionen.slice(0, 8).every((e) => e.r === 13)).toBe(true);
  });
});

describe('Rüttelplatte (Beben, ebnet ein)', () => {
  function hügelwelt(): ReturnType<typeof welt> {
    const t = eben();
    // Säule und Mulde, weit weg von den Panzern
    for (let x = 580; x < 620; x++)
      for (let y = BODEN - 50; y < BODEN; y++) t.mask[y * 1600 + x] = DIRT;
    for (let x = 700; x < 740; x++)
      for (let y = BODEN; y < BODEN + 30; y++) t.mask[y * 1600 + x] = 0;
    return welt(
      [
        { col: 100, team: 0 },
        { col: 160, team: 0 },
        { col: 1000, team: 1 },
        { col: 1300, team: 2 },
      ],
      t,
    );
  }

  it('Rüttelplatte: 10 Schaden je Gegner, kein Selbstschaden, ebnet das Gelände ein', () => {
    const w = hügelwelt();
    const vorher = rauheit(w.terrain, 540, 780);
    schuss(w, 'Rüttelplatte', 400);
    // ohne Geschoss
    expect(w.trails.get(0)).toEqual([]);
    const maxHp = w.tanks[0]!.maxHp;
    expect(w.tanks.map((t) => maxHp - t.hp)).toEqual([0, 0, 10, 10]);
    expect(rauheit(w.terrain, 540, 780)).toBeLessThan(vorher);
    expect(w.terrain.surfaceY(600)).toBeGreaterThan(BODEN - 50);
    expect(w.terrain.surfaceY(720)).toBeLessThan(BODEN + 30);
  });

  it('Rüttelplatte wirkt auch, wenn außerhalb eines Ticks gefeuert wird (gleichzeitig)', () => {
    const w = welt([ICH, GEGNER]);
    w.tanks[0]!.weapon = waffeNamens('Rüttelplatte').id;
    expect(w.shoot(w.tanks[0]!, true)).toBe(true);
    expect(w.isQuiet()).toBe(false);
    for (let i = 0; i < 200 && !w.isQuiet(); i++) w.step();
    expect(w.isQuiet()).toBe(true);
    expect(w.tanks.map((t) => t.maxHp - t.hp)).toEqual([0, 10]);
  });

  it('Bots schätzen die Rüttelplatte richtig ein: Schaden an jedem Gegner, egal wohin', () => {
    const w = hügelwelt();
    const platte = waffeNamens('Rüttelplatte');
    expect(evaluateShot(w, w.tanks[0]!, 900, 10, platte)).toBe(20000);
  });

  it('Großes Rütteln: 15 Schaden je Gegner, ebnet stärker als die Rüttelplatte', () => {
    const a = hügelwelt();
    const b = hügelwelt();
    schuss(a, 'Rüttelplatte', 400);
    schuss(b, 'Großes Rütteln', 400);
    const maxHp = b.tanks[0]!.maxHp;
    expect(b.tanks.map((t) => maxHp - t.hp)).toEqual([0, 0, 15, 15]);
    expect(rauheit(b.terrain, 540, 780)).toBeLessThan(rauheit(a.terrain, 540, 780));
  });
});

describe('Blindschleiche (Schlange)', () => {
  const SCHLANGEN: [string, number][] = [
    ['Blindschleiche', 15],
    ['Würgeschlange', 25],
    ['Königskobra', 35],
  ];
  for (const [name, schaden] of SCHLANGEN) {
    it(`${name}: 10 Explosionen, kriecht vom Einschlag weg, ${schaden} Schaden je Treffer`, () => {
      const w = welt([ICH, FERN]);
      const l = schuss(w, name, 800);
      expect(l.explosionen.length).toBe(10);
      expect(l.explosionen[0]!.x).toBe(800);
      expect(l.explosionen.some((e) => e.x !== 800 || e.y !== l.explosionen[0]!.y)).toBe(true);
      const w2 = welt([ICH, { col: 800, team: 1 }]);
      const l2 = schuss(w2, name, 800);
      expect(l2.verlust % schaden).toBe(0);
      expect(l2.verlust).toBeGreaterThanOrEqual(schaden);
    });
  }

  it('die Würgeschlange geht öfter senkrecht nach unten als die Blindschleiche', () => {
    const tiefe = (name: string): number => {
      let summe = 0;
      for (let seed = 1; seed <= 12; seed++) {
        const w = welt([ICH, FERN]);
        w.rng.setState(seed * 7919);
        const l = schuss(w, name, 800);
        summe += Math.max(...l.explosionen.map((e) => e.y)) - l.explosionen[0]!.y;
      }
      return summe;
    };
    expect(tiefe('Würgeschlange')).toBeGreaterThan(tiefe('Blindschleiche'));
  });
});

describe('Reißverschluss (Pendeln am Boden)', () => {
  const ZIPP: [string, number, number, number][] = [
    // Name, Schaden je Kontakt, Kontakte mindestens, höchstens
    ['Reißverschluss', 4, 6, 8],
    ['Doppelzipp', 2, 12, 16],
    ['Zipperlein-Quartett', 2, 15, 40],
  ];
  for (const [name, schaden, min, max] of ZIPP) {
    it(`${name}: trifft bei jedem Kontakt (${schaden}), ohne Explosion und Geländeschaden`, () => {
      const w = welt([ICH, { col: 1000, team: 1 }]);
      const vorher = w.terrain.mask.slice();
      const l = schuss(w, name, 1000);
      expect(l.explosionen.length).toBe(0);
      expect(maskeGleich(w.terrain.mask, vorher)).toBe(true);
      const kontakte = l.verlust / schaden;
      expect(kontakte).toBeGreaterThanOrEqual(min);
      expect(kontakte).toBeLessThanOrEqual(max);
      expect(l.verlust).toBeGreaterThanOrEqual(schaden * min);
    });
  }

  it('pendelt über eine steile Klippe hinauf und wieder hinunter', () => {
    const w = welt([ICH, FERN]);
    for (let x = 815; x < 1000; x++)
      for (let y = BODEN - 100; y < BODEN; y++) w.terrain.mask[y * w.terrain.width + x] = 1;
    w.step([
      {
        tankId: 0,
        move: 0,
        angle: 600,
        power: 55,
        weaponId: waffeNamens('Reißverschluss').id,
        confirm: true,
      },
    ]);
    const p = w.projectiles[0]!;
    p.x = 800 * 4096;
    p.y = (BODEN - 30) * 4096;
    p.vx = p.vy = 0;
    const orte: string[] = [];
    for (let i = 0; i < 300 && !w.isQuiet(); i++) {
      w.step();
      const e = w.effekte[0];
      if (!e) continue;
      const ort =
        e.x >= 815 && e.y < BODEN - 100 ? 'oben' : e.x < 790 && e.y > BODEN - 20 ? 'unten' : '';
      if (ort && orte[orte.length - 1] !== ort) orte.push(ort);
    }
    expect(orte.slice(0, 3)).toEqual(['oben', 'unten', 'oben']);
  });

  it('Doppelzipp hat zwei Kugeln, Quartett vier, die weiter pendeln als die erste', () => {
    for (const [name, n] of [
      ['Doppelzipp', 2],
      ['Zipperlein-Quartett', 4],
    ] as const) {
      const w = welt([ICH, FERN]);
      w.step([
        {
          tankId: 0,
          move: 0,
          angle: 600,
          power: 55,
          weaponId: waffeNamens(name).id,
          confirm: true,
        },
      ]);
      const p = w.projectiles[0]!;
      p.x = 800 * 4096;
      p.y = (BODEN - 30) * 4096;
      p.vx = p.vy = 0;
      let maxEffekte = 0;
      for (let i = 0; i < 200 && !w.isQuiet(); i++) {
        w.step();
        maxEffekte = Math.max(maxEffekte, w.effekte.length);
      }
      expect(maxEffekte).toBe(n);
    }
  });
});

describe('Schmied (Männchen, Gestank, Amboss)', () => {
  it('Garle: 40 Schaden auf kleinem Feld, eine Explosion, keine Effekte', () => {
    const w = welt([ICH, { col: 1020, team: 1 }]);
    const l = schuss(w, 'Garle', 1000);
    expect(l.explosionen.length).toBe(1);
    expect(l.explosionen[0]!.r).toBe(16);
    expect(l.verlust).toBe(40);
  });

  it('Fischtonne: 40 + 5 × 3, die Wolke steht kurz und verschwindet', () => {
    const w = welt([ICH, { col: 1012, team: 1 }]);
    const l = schuss(w, 'Fischtonne', 1000);
    expect(l.explosionen.length).toBe(1);
    expect(l.verlust).toBe(40 + 15);
    expect(l.trefferTicks.length).toBe(1 + 3);
    expect(l.ticks).toBeGreaterThanOrEqual(44);
    // außerhalb der Explosion, aber in der Wolke: nur der Gestank
    const w2 = welt([ICH, { col: 1034, team: 1 }]);
    expect(schuss(w2, 'Fischtonne', 1000).verlust).toBe(15);
  });

  it('Schmiedholdt: dazu fällt ein Amboss herab und explodiert (40)', () => {
    const w = welt([ICH, { col: 1012, team: 1 }]);
    const l = schuss(w, 'Schmiedholdt', 1000);
    expect(l.explosionen.length).toBe(2);
    expect(l.explosionen[1]!.r).toBe(22);
    expect(l.explosionen[1]!.x).toBe(1000);
    expect(l.verlust).toBe(40 + 15 + 40);
    // Der Amboss fällt erst nach der Wolke
    expect(l.trefferTicks[l.trefferTicks.length - 1]! - l.trefferTicks[0]!).toBeGreaterThan(44);
  });
});

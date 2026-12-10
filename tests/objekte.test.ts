import { describe, expect, it } from 'vitest';
import { creatorLayout } from '../src/render/creator';
import { SUB_ONE, fire, stepProjectile, type Projectile } from '../src/sim/projectile';
import { Rng } from '../src/sim/rng';
import { loadMatch, saveMatch } from '../src/sim/save';
import { createTank, tankCol } from '../src/sim/tank';
import { DIRT, ROCK, ROCK_H, Terrain } from '../src/sim/terrain';
import { WEAPONS, waffeNamens } from '../src/sim/weapons';
import { World } from '../src/sim/world';
import { Match } from '../src/sim/turn';
import {
  abprallen,
  neueObjekte,
  type Bumper,
  type Feld,
  type Objekte,
  type Portal,
} from '../src/sim/objekte';
import {
  FELD_CHANCE,
  FELD_DAUER,
  PORTAL_ABSTAND,
  TANK_SPERRE,
  objekteNeueRunde,
  objekteStart,
} from '../src/sim/objektePlatz';
import { Creator } from '../src/ui/creator';
import {
  bereinigen,
  matchAus,
  standardEinstellungen,
  type Einstellungen,
} from '../src/ui/einstellungen';

const B = 1600;
const H = 900;
const BODEN = 700;

function eben(): Terrain {
  const t = new Terrain(B, H);
  for (let x = 0; x < B; x++) {
    for (let y = BODEN; y < H; y++) t.mask[y * B + x] = y >= H - ROCK_H ? ROCK : DIRT;
  }
  return t;
}

function welt(cols: number[]): World {
  const terrain = eben();
  const tanks = cols.map((c, i) => createTank(i, i, c, terrain));
  const w = new World(1, terrain, tanks, new Rng(7));
  w.wind = 0;
  return w;
}

/** Ein Geschoss ohne Schwerkraft an (x, y) Pixel mit Geschwindigkeit (vx, vy) Pixel pro Tick. */
function geschoss(x: number, y: number, vx: number, vy: number): Projectile {
  const [p] = fire(createTank(0, 0, 100, eben()), WEAPONS[0]!);
  p!.x = x * SUB_ONE;
  p!.y = y * SUB_ONE;
  p!.vx = vx * SUB_ONE;
  p!.vy = vy * SUB_ONE;
  p!.gravity = false;
  p!.windproof = true;
  return p!;
}

const strich = (x: number, y: number, x2: number, y2: number): Bumper => ({
  art: 'strich',
  x,
  y,
  x2,
  y2,
  r: 0,
});
const kreis = (x: number, y: number, r: number): Bumper => ({
  art: 'kreis',
  x,
  y,
  x2: 0,
  y2: 0,
  r,
});
const feld = (id: number, faktor: 2 | 3, x: number, y: number): Feld => ({
  id,
  faktor,
  x,
  y,
  r: 34,
  bleibt: 2,
});

function fliege(p: Projectile, o: Objekte, ticks: number): void {
  const t = eben();
  for (let i = 0; i < ticks; i++) stepProjectile(p, t, [], 0, o);
}

describe('Bumper', () => {
  it('Strich: ein senkrecht fallendes Geschoss prallt gerade zurück, mit 9/10 Tempo', () => {
    const o = neueObjekte();
    o.bumper.push(strich(300, 300, 400, 300));
    const p = geschoss(350, 250, 0, 5);
    fliege(p, o, 20);
    expect(p.vx).toBe(0);
    expect(p.vy).toBe(Math.trunc((-5 * SUB_ONE * 9) / 10));
    // und es fliegt wirklich wieder nach oben
    expect(p.y / SUB_ONE).toBeLessThan(300);
  });

  it('Strich, schräg (45 Grad): Einfallswinkel gleich Ausfallswinkel', () => {
    const o = neueObjekte();
    o.bumper.push(strich(300, 300, 500, 300));
    const p = geschoss(300, 250, 4, 4);
    fliege(p, o, 30);
    expect(p.vx).toBe(Math.trunc((4 * SUB_ONE * 9) / 10));
    expect(p.vy).toBe(Math.trunc((-4 * SUB_ONE * 9) / 10));
  });

  it('Strich von unten: prallt nach unten ab', () => {
    const o = neueObjekte();
    o.bumper.push(strich(300, 300, 400, 300));
    const p = geschoss(350, 360, 0, -5);
    fliege(p, o, 30);
    expect(p.vy).toBeGreaterThan(0);
  });

  it('geneigter Strich lenkt seitlich ab', () => {
    const o = neueObjekte();
    // steigt nach rechts: ein fallendes Geschoss wird nach links geworfen
    o.bumper.push(strich(300, 350, 400, 250));
    const p = geschoss(350, 250, 0, 5);
    fliege(p, o, 30);
    // 45 Grad: das senkrechte Fallen wird zu einem waagerechten Flug nach links
    expect(p.vx).toBeCloseTo(-4.5 * SUB_ONE, -2);
    expect(Math.abs(p.vy)).toBeLessThan(SUB_ONE / 20);
  });

  it('Kreis: frontal zurück, Tempo 9/10', () => {
    const o = neueObjekte();
    o.bumper.push(kreis(500, 300, 25));
    const p = geschoss(400, 300, 6, 0);
    fliege(p, o, 30);
    expect(p.vx).toBe(Math.trunc((-6 * SUB_ONE * 9) / 10));
    expect(p.vy).toBe(0);
  });

  it('Kreis: außermittiger Treffer wird zur Seite abgelenkt', () => {
    const o = neueObjekte();
    o.bumper.push(kreis(500, 300, 25));
    const p = geschoss(400, 285, 6, 0);
    fliege(p, o, 30);
    expect(p.vx).toBeLessThan(0);
    expect(p.vy).toBeLessThan(0);
  });

  it('Abprallen ändert nur, wer auf die Fläche zufliegt', () => {
    const p = geschoss(0, 0, 3, 0);
    expect(abprallen(p, 1, 0)).toBe(false);
    expect(p.vx).toBe(3 * SUB_ONE);
  });

  it('Bumper sind unzerstörbar: eine Explosion daneben ändert nichts', () => {
    const w = welt([200, 1400]);
    w.objekte.bumper.push(kreis(800, 300, 20));
    const vorher = JSON.stringify(w.objekte);
    w.explodeAt({ radius: 60, damage: 50, terrain: 'destroy' }, 800, 300, { shooter: 0 });
    expect(JSON.stringify(w.objekte)).toBe(vorher);
  });
});

describe('x2- und x3-Felder', () => {
  it('setzen boost auf 2 oder 3, nur einmal und ohne zu stapeln', () => {
    const o = neueObjekte();
    o.felder.push(feld(1, 2, 400, 300), feld(2, 2, 480, 300));
    const p = geschoss(300, 300, 5, 0);
    fliege(p, o, 40);
    expect(p.boost).toBe(2);

    const o3 = neueObjekte();
    o3.felder.push(feld(1, 3, 400, 300));
    const q = geschoss(300, 300, 5, 0);
    fliege(q, o3, 40);
    expect(q.boost).toBe(3);

    // x2 dann x3 und x3 dann x2: es zählt das stärkere
    for (const faktoren of [
      [2, 3],
      [3, 2],
    ] as const) {
      const ox = neueObjekte();
      ox.felder.push(feld(1, faktoren[0], 400, 300), feld(2, faktoren[1], 500, 300));
      const r = geschoss(300, 300, 5, 0);
      fliege(r, ox, 60);
      expect(r.boost).toBe(3);
    }
  });

  it('ein Geschoss daneben bleibt bei 1', () => {
    const o = neueObjekte();
    o.felder.push(feld(1, 2, 400, 300));
    const p = geschoss(300, 400, 5, 0);
    fliege(p, o, 40);
    expect(p.boost).toBe(1);
  });

  it('x3 ist eine Raute: die Ecke des Quadrats außen zählt nicht', () => {
    const o = neueObjekte();
    o.felder.push(feld(1, 3, 400, 300));
    const p = geschoss(300, 270, 5, 0); // 30 darüber: im Kreis r=34, aber 30+x > 34 in der Raute
    fliege(p, o, 15); // bleibt bei x ≤ 375, dort |dx| + 30 > 34
    expect(p.boost).toBe(1);
  });

  function schadenDurchFeld(feldY: number | null): number {
    const w = welt([400, 600]);
    if (feldY !== null) w.objekte.felder.push(feld(1, 2, 500, feldY));
    const foot = 700;
    if (feldY !== null) w.objekte.felder[0]!.y = foot - 8 + (feldY - 8);
    w.step([{ tankId: 0, move: 0, angle: 0, power: 100, confirm: true }]);
    for (let i = 0; i < 400 && !w.isQuiet(); i++) w.step();
    return 200 - w.tanks[1]!.hp;
  }

  it('verdoppelt den Schaden genau einmal', () => {
    const normal = schadenDurchFeld(null);
    expect(normal).toBeGreaterThan(0);
    // feldY = 8 legt das Feld auf die Flughöhe; 300 weit darüber trifft es nicht
    expect(schadenDurchFeld(8)).toBe(2 * normal);
    expect(schadenDurchFeld(-300)).toBe(normal);
  });

  it('Teile erben den Bonus (Ananas teilt sich nach dem Feld)', () => {
    const w = welt([200, 1400]);
    w.objekte.felder.push(feld(1, 3, 320, 640));
    const t = w.tanks[0]!;
    t.weapon = WEAPONS.indexOf(waffeNamens('Ananas-Trio'));
    t.angle = 450;
    t.power = 60;
    w.step([{ tankId: 0, move: 0, angle: 450, power: 60, confirm: true }]);
    // Flug mit Schwerkraft: das Feld auf der Flugbahn suchen, indem wir es um das Geschoss legen
    let teile = 0;
    for (let i = 0; i < 1500 && !w.isQuiet(); i++) {
      const p = w.projectiles[0];
      if (p && i === 10) {
        w.objekte.felder[0]!.x = Math.floor(p.x / SUB_ONE) + 30;
        w.objekte.felder[0]!.y = Math.floor(p.y / SUB_ONE) - 10;
      }
      w.step();
      if (w.projectiles.length > 1) {
        teile = w.projectiles.length;
        expect(w.projectiles.every((q) => q.boost === 3)).toBe(true);
        break;
      }
    }
    expect(teile).toBeGreaterThan(1);
  });
});

describe('Portale', () => {
  const paar = (): Portal[] => [
    { paar: 0, ende: 0, x: 400, y: 300, r: 20 },
    { paar: 0, ende: 1, x: 1000, y: 200, r: 20 },
  ];

  it('versetzt mit gleicher Geschwindigkeit ans andere Portal und fliegt weiter', () => {
    const o = neueObjekte();
    o.portale = paar();
    const p = geschoss(300, 300, 5, 1);
    let versetzt = false;
    const t = eben();
    for (let i = 0; i < 60; i++) {
      stepProjectile(p, t, [], 0, o);
      if (p.x / SUB_ONE > 900) versetzt = true;
    }
    expect(versetzt).toBe(true);
    expect(p.vx).toBe(5 * SUB_ONE);
    expect(p.vy).toBe(1 * SUB_ONE);
    // kam am zweiten Portal heraus und wurde nicht gleich zurückgeholt
    expect(p.x / SUB_ONE).toBeGreaterThan(1000);
  });

  it('wirkt in beide Richtungen', () => {
    const o = neueObjekte();
    o.portale = paar();
    const p = geschoss(1100, 200, -5, 0);
    fliege(p, o, 40);
    expect(p.x / SUB_ONE).toBeLessThan(400);
    expect(p.vx).toBe(-5 * SUB_ONE);
  });

  it('ein Geschoss, das das Portal nur streift, bleibt unberührt', () => {
    const o = neueObjekte();
    o.portale = paar();
    const p = geschoss(300, 340, 5, 0);
    fliege(p, o, 30);
    expect(p.x / SUB_ONE).toBeGreaterThan(400);
    expect(p.x / SUB_ONE).toBeLessThan(600);
  });
});

function allesAn(seed: number, panzer = [130, 600, 1100, 1470]): World {
  const setups = panzer.map((col, i) => ({ team: i, col }));
  return World.create(seed, setups, undefined, { bumper: true, felder: true, portale: 'zufall' });
}

function huellen(o: Objekte): { x: number; y: number; r: number }[] {
  return [
    ...o.bumper.map((b) =>
      b.art === 'kreis'
        ? { x: b.x, y: b.y, r: b.r }
        : { x: (b.x + b.x2) / 2, y: (b.y + b.y2) / 2, r: Math.hypot(b.x2 - b.x, b.y2 - b.y) / 2 },
    ),
    ...o.felder,
    ...o.portale,
  ];
}

describe('Platzierung', () => {
  it('ist deterministisch (gleicher Seed, gleiche Objekte, gleiche Prüfsumme)', () => {
    const a = allesAn(42);
    const b = allesAn(42);
    expect(a.objekte).toEqual(b.objekte);
    expect(a.hash()).toBe(b.hash());
    expect(allesAn(43).objekte).not.toEqual(a.objekte);
  });

  it('ohne Optionen entsteht nichts und es wird kein Zufall gezogen', () => {
    const w = World.create(5, [
      { team: 0, col: 130 },
      { team: 1, col: 1470 },
    ]);
    const v = World.create(
      5,
      [
        { team: 0, col: 130 },
        { team: 1, col: 1470 },
      ],
      undefined,
      {},
    );
    expect(v.objekte.bumper).toHaveLength(0);
    expect(w.objekte.optionen).toEqual({ bumper: false, felder: false, portale: 'aus' });
    expect(v.rng.getState()).toBe(w.rng.getState());
  });

  it('Objekte stehen in der Luft, weit von Panzern und Rand, ohne Überlappung', () => {
    let bumper = 0;
    let portale = 0;
    for (let seed = 1; seed <= 25; seed++) {
      const w = allesAn(seed);
      const o = w.objekte;
      bumper += o.bumper.length;
      portale += o.portale.length;
      const hs = huellen(o);
      for (const h of hs) {
        expect(h.x - h.r, `Seed ${seed}`).toBeGreaterThanOrEqual(0);
        expect(h.x + h.r).toBeLessThanOrEqual(B);
        expect(h.y - h.r).toBeGreaterThanOrEqual(0);
        for (let yy = Math.floor(h.y - h.r); yy <= h.y + h.r; yy += 3) {
          for (let xx = Math.floor(h.x - h.r); xx <= h.x + h.r; xx += 3) {
            expect(w.terrain.isSolid(xx, yy), `Seed ${seed}: Gelände in Objekt`).toBe(false);
          }
        }
        for (const t of w.tanks)
          expect(Math.abs(tankCol(t) - h.x)).toBeGreaterThan(h.r + TANK_SPERRE - 2);
      }
      for (let i = 0; i < hs.length; i++) {
        for (let j = i + 1; j < hs.length; j++) {
          const d = Math.hypot(hs[i]!.x - hs[j]!.x, hs[i]!.y - hs[j]!.y);
          expect(d).toBeGreaterThan(hs[i]!.r + hs[j]!.r);
        }
      }
      // Portale stehen paarweise und weit auseinander
      for (const p of o.portale.filter((q) => q.ende === 0)) {
        const z = o.portale.find((q) => q.paar === p.paar && q.ende === 1);
        expect(z).toBeDefined();
        expect(Math.abs(z!.x - p.x)).toBeGreaterThanOrEqual(PORTAL_ABSTAND);
      }
    }
    expect(bumper).toBeGreaterThan(25 * 2);
    expect(portale).toBeGreaterThan(25);
  });

  it('feste Portale bleiben über die Runden, zufällige ziehen um', () => {
    const setups = [
      { team: 0, col: 130 },
      { team: 1, col: 1470 },
    ];
    const fest = World.create(9, setups, undefined, { portale: 'fest' });
    const vorher = JSON.stringify(fest.objekte.portale);
    expect(fest.objekte.portale).toHaveLength(2);
    for (let i = 0; i < 5; i++) objekteNeueRunde(fest);
    expect(JSON.stringify(fest.objekte.portale)).toBe(vorher);

    const zufall = World.create(9, setups, undefined, { portale: 'zufall' });
    const erste = JSON.stringify(zufall.objekte.portale);
    let anders = false;
    for (let i = 0; i < 5; i++) {
      objekteNeueRunde(zufall);
      if (JSON.stringify(zufall.objekte.portale) !== erste) anders = true;
    }
    expect(anders).toBe(true);
  });

  it('Felder: Lebensdauer 1 bis 3 Runden, Chance etwa 40 % pro Runde', () => {
    const w = World.create(
      3,
      [
        { team: 0, col: 130 },
        { team: 1, col: 1470 },
      ],
      undefined,
      { felder: true },
    );
    w.objekte.felder = [];
    const gesehen = new Map<number, number>();
    const neu = new Set<number>();
    const runden = 600;
    for (let r = 0; r < runden; r++) {
      const vor = new Set(w.objekte.felder.map((f) => f.id));
      objekteNeueRunde(w);
      for (const f of w.objekte.felder) {
        gesehen.set(f.id, (gesehen.get(f.id) ?? 0) + 1);
        if (!vor.has(f.id)) neu.add(f.id);
        expect(f.bleibt).toBeGreaterThanOrEqual(1);
        expect(f.bleibt).toBeLessThanOrEqual(FELD_DAUER.max);
      }
    }
    const rate = neu.size / runden;
    expect(rate).toBeGreaterThan((FELD_CHANCE - 10) / 100);
    expect(rate).toBeLessThan((FELD_CHANCE + 10) / 100);
    // jedes Feld war 1 bis 3 Runden zu sehen (das letzte kann abgeschnitten sein)
    for (const n of gesehen.values()) expect(n).toBeLessThanOrEqual(FELD_DAUER.max);
    expect([...gesehen.values()].some((n) => n === 1)).toBe(true);
    expect([...gesehen.values()].some((n) => n === 3)).toBe(true);
  });

  it('ein Feld mit bleibt 2 überlebt genau eine neue Runde', () => {
    const w = welt([130, 1470]);
    w.objekte = neueObjekte({ felder: true });
    w.objekte.felder.push({ ...feld(99, 2, 800, 300), bleibt: 2 });
    objekteNeueRunde(w);
    expect(w.objekte.felder.find((f) => f.id === 99)?.bleibt).toBe(1);
    objekteNeueRunde(w);
    expect(w.objekte.felder.find((f) => f.id === 99)).toBeUndefined();
  });

  it('Felder entstehen nur zwischen zwei Gegnern, nie bei Freunden allein', () => {
    const w = welt([130, 300]);
    w.tanks[1]!.team = 0; // Freunde
    w.tanks[0]!.team = 0;
    w.objekte = neueObjekte({ felder: true });
    for (let i = 0; i < 100; i++) objekteNeueRunde(w);
    expect(w.objekte.felder).toHaveLength(0);
    objekteStart(w);
    expect(w.objekte.felder).toHaveLength(0);
  });
});

describe('Spielstand mit Objekten', () => {
  it('Speichern und Laden ergibt dieselbe Prüfsumme und dieselben Objekte', () => {
    const m = Match.create(
      17,
      [
        { team: 0, col: 130 },
        { team: 1, col: 1470 },
      ],
      { objekte: { bumper: true, felder: true, portale: 'fest' } },
    );
    expect(m.world.objekte.bumper.length).toBeGreaterThan(0);
    const kopie = loadMatch(JSON.parse(JSON.stringify(saveMatch(m))));
    expect(kopie.world.objekte).toEqual(m.world.objekte);
    expect(kopie.hash()).toBe(m.hash());
    // die Kopie ist unabhängig
    kopie.world.objekte.bumper.pop();
    expect(kopie.hash()).not.toBe(m.hash());
  });
});

describe('Game Creator: Objekte', () => {
  const ohneUeberlappung = (e: Einstellungen): void => {
    const l = creatorLayout(e);
    for (const k of l.knoepfe) expect(k.feld.y + k.feld.h).toBeLessThanOrEqual(900);
    for (let i = 0; i < l.knoepfe.length; i++) {
      for (let j = i + 1; j < l.knoepfe.length; j++) {
        const a = l.knoepfe[i]!.feld;
        const b = l.knoepfe[j]!.feld;
        const ueber = a.x < b.x + b.b && b.x < a.x + a.b && a.y < b.y + b.h && b.y < a.y + a.h;
        expect(ueber, `${l.knoepfe[i]!.id} / ${l.knoepfe[j]!.id}`).toBe(false);
      }
    }
  };

  it('Standard: alles aus; bereinigen übernimmt und prüft die Werte', () => {
    const e = standardEinstellungen();
    expect([e.bumper, e.felder, e.portale]).toEqual([false, false, 'aus']);
    const b = bereinigen({ bumper: true, felder: true, portale: 'zufall' });
    expect([b.bumper, b.felder, b.portale]).toEqual([true, true, 'zufall']);
    const kaputt = bereinigen({ portale: 'x' as never, bumper: 3 as never });
    expect([kaputt.bumper, kaputt.portale]).toEqual([false, 'aus']);
  });

  it('Knöpfe schalten Bumper und Felder um und blättern die Portale durch', () => {
    const c = new Creator(standardEinstellungen());
    c.klick('bumper:+');
    c.klick('felder:-');
    expect([c.e.bumper, c.e.felder]).toEqual([true, true]);
    c.klick('bumper:+');
    expect(c.e.bumper).toBe(false);
    const reihe: string[] = [];
    for (let i = 0; i < 3; i++) {
      c.klick('portale:+');
      reihe.push(c.e.portale);
    }
    expect(reihe).toEqual(['fest', 'zufall', 'aus']);
    c.klick('portale:-');
    expect(c.e.portale).toBe('zufall');
  });

  it('Layout: Objekt-Zeilen überlappen nichts, auch mit 7 Bots', () => {
    for (const n of [1, 3, 7]) {
      const e = standardEinstellungen();
      e.bots = Array.from({ length: n }, () => ({ team: 1, stufe: 'mittel' as const }));
      ohneUeberlappung(e);
      const felder = creatorLayout(e).zeilen.map((z) => z.feld);
      expect(felder).toEqual(expect.arrayContaining(['bumper', 'felder', 'portale']));
    }
  });

  it('matchAus gibt die Optionen an die Welt', () => {
    const e = standardEinstellungen();
    e.bumper = true;
    e.felder = true;
    e.portale = 'fest';
    const m = matchAus(e, 5);
    expect(m.world.objekte.optionen).toEqual({ bumper: true, felder: true, portale: 'fest' });
    expect(m.world.objekte.bumper.length).toBeGreaterThan(0);
    expect(m.world.objekte.portale).toHaveLength(2);
    const aus = matchAus(standardEinstellungen(), 5);
    expect(aus.world.objekte.bumper).toHaveLength(0);
  });
});

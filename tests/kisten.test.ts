import { describe, expect, it } from 'vitest';
import { SchadenZahlen, kistenText } from '../src/app/schadenZahlen';
import { creatorLayout } from '../src/render/creator';
import { toFp } from '../src/sim/fixed';
import {
  KISTEN_MAX,
  KISTE_CHANCE,
  KISTE_H,
  SCHWEBE_HOEHE,
  KISTE_RUESTUNG,
  kistenNeueRunde,
  kistenSchritt,
  type Kiste,
  type KistenInhalt,
} from '../src/sim/kisten';
import { neueObjekte } from '../src/sim/objekte';
import { SUB_ONE, fire, stepProjectile } from '../src/sim/projectile';
import { Rng } from '../src/sim/rng';
import { loadMatch, saveMatch } from '../src/sim/save';
import { createTank, tankCol } from '../src/sim/tank';
import { DIRT, ROCK, ROCK_H, Terrain } from '../src/sim/terrain';
import { Match } from '../src/sim/turn';
import { WEAPONS } from '../src/sim/weapons';
import { World } from '../src/sim/world';
import { Creator } from '../src/ui/creator';
import { bereinigen, matchAus, standardEinstellungen } from '../src/ui/einstellungen';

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
  w.objekte = neueObjekte({ kisten: true });
  w.wind = 0;
  return w;
}

function kiste(
  w: World,
  x: number,
  y: number,
  inhalt: KistenInhalt[],
  art: Kiste['art'] = 'boden',
): Kiste {
  const k: Kiste = { id: w.objekte.naechsteId++, art, x: toFp(x), y: toFp(y), vy: 0, inhalt };
  w.objekte.kisten.push(k);
  return k;
}

const WAFFE: KistenInhalt = { art: 'waffe', id: 3 };
const ITEM: KistenInhalt = { art: 'item', id: 2 };
const RUESTUNG: KistenInhalt = { art: 'ruestung', menge: KISTE_RUESTUNG };

describe('Kisten: Erscheinen', () => {
  it('nur mit Option, höchstens KISTEN_MAX, fallend und schwebend, 2 bis 3 Teile', () => {
    const w = welt([200, 1400]);
    w.objekte.optionen.kisten = false;
    for (let i = 0; i < 50; i++) kistenNeueRunde(w);
    expect(w.objekte.kisten).toHaveLength(0);

    w.objekte.optionen.kisten = true;
    const arten = new Set<string>();
    let neu = 0;
    for (let i = 0; i < 300; i++) {
      const vorher = w.objekte.kisten.length;
      kistenNeueRunde(w);
      if (w.objekte.kisten.length > vorher) neu++;
      expect(w.objekte.kisten.length).toBeLessThanOrEqual(KISTEN_MAX);
      for (const k of w.objekte.kisten) {
        arten.add(k.art);
        expect(k.inhalt.length).toBeGreaterThanOrEqual(2);
        expect(k.inhalt.length).toBeLessThanOrEqual(3);
        for (const t of w.tanks)
          expect(Math.abs(tankCol(t) - (k.x >> 8))).toBeGreaterThanOrEqual(60);
        // Boden-Kisten fallen oben ins Bild, Schwebe-Kisten hängen deutlich über dem Boden
        if (k.art === 'boden') expect(k.y >> 8).toBeLessThanOrEqual(80);
        else {
          expect(k.y >> 8).toBeGreaterThanOrEqual(SCHWEBE_HOEHE.min);
          expect(k.y >> 8).toBeLessThanOrEqual(BODEN - 110);
        }
      }
      // ab und zu holt jemand eine
      if (i % 4 === 3) w.objekte.kisten.shift();
    }
    expect(arten).toEqual(new Set(['boden', 'schwebe']));
    expect(neu).toBeGreaterThan(30);
    expect(KISTEN_MAX).toBe(2);
    expect(KISTE_CHANCE).toBe(33);
  });

  it('kommt in Matches zu Rundenbeginn und bleibt über die Runde hinaus', () => {
    let gesehen = false;
    for (let seed = 1; seed < 20 && !gesehen; seed++) {
      const m = Match.create(
        seed,
        [
          { team: 0, col: 300 },
          { team: 1, col: 1300 },
        ],
        {
          objekte: { kisten: true },
        },
      );
      gesehen = m.world.objekte.kisten.length > 0;
    }
    expect(gesehen).toBe(true);
  });
});

describe('Kisten: Fallen und Schweben', () => {
  it('Boden-Kiste fällt ins Bild und bleibt liegen, wo sie aufsetzt', () => {
    const w = welt([200]);
    w.wind = 20;
    const k = kiste(w, 800, 40, [ITEM]);
    for (let i = 0; i < 300; i++) kistenSchritt(w);
    expect(k.x).toBe(toFp(800)); // kein Wind
    expect(k.y >> 8).toBe(BODEN);
    for (let i = 0; i < 1000; i++) kistenSchritt(w);
    expect(w.objekte.kisten).toEqual([k]);
    expect(k.y >> 8).toBe(BODEN);
  });

  it('Schwebe-Kiste bleibt fest in der Luft', () => {
    const w = welt([200]);
    w.wind = 20;
    const k = kiste(w, 800, 300, [ITEM], 'schwebe');
    for (let i = 0; i < 1000; i++) kistenSchritt(w);
    expect(w.objekte.kisten).toEqual([k]);
    expect([k.x, k.y]).toEqual([toFp(800), toFp(300)]);
  });

  it('liegende Kiste fällt in einen Krater nach', () => {
    const w = welt([200]);
    const k = kiste(w, 800, BODEN, [ITEM]);
    w.terrain.carve(800, BODEN, 30);
    for (let i = 0; i < 200; i++) kistenSchritt(w);
    expect(k.y >> 8).toBeGreaterThan(BODEN + 20);
    expect(w.terrain.isSolid(800, k.y >> 8)).toBe(true);
  });
});

describe('Kisten: Holen', () => {
  it('hinfahren gibt den Inhalt, die Kiste ist weg', () => {
    const w = welt([780, 1400]);
    const t = w.tanks[0]!;
    t.unbegrenzt = false;
    t.waffen = [];
    t.items = [0, 0, 0, 0];
    t.armor = 0;
    const gesehen: number[] = [];
    w.observer = { kiste: (id) => gesehen.push(id) };
    kiste(w, 830, BODEN, [WAFFE, ITEM, RUESTUNG]);
    for (let i = 0; i < 200 && w.objekte.kisten.length > 0; i++) {
      w.step([{ tankId: 0, move: 1, angle: 900, power: 50 }]);
    }
    expect(w.objekte.kisten).toHaveLength(0);
    expect(t.waffen).toEqual([3]);
    expect(t.items).toEqual([0, 0, 1, 0]);
    expect(t.armor).toBe(Math.min(t.maxArmor, KISTE_RUESTUNG));
    expect(gesehen).toEqual([0]);
  });

  it('Schwebe-Kisten kann man nicht anfahren', () => {
    const w = welt([800]);
    kiste(w, 800, BODEN - 5, [ITEM], 'schwebe');
    kistenSchritt(w);
    expect(w.objekte.kisten).toHaveLength(1);
  });

  it('ein Geschoss fliegt durch die Schwebe-Kiste, holt sie für den Schützen und fliegt weiter', () => {
    const w = welt([200, 1400]);
    const t = w.tanks[0]!;
    t.items = [0, 0, 0, 0];
    kiste(w, 800, BODEN - 200, [ITEM], 'schwebe');
    const [p] = fire(t, WEAPONS[0]!);
    p!.x = 700 * SUB_ONE;
    p!.y = (BODEN - 208) * SUB_ONE;
    p!.vx = 5 * SUB_ONE;
    p!.vy = 0;
    p!.gravity = false;
    p!.windproof = true;
    p!.leftOwner = true;
    w.projectiles = [p!];
    for (let i = 0; i < 40; i++) w.step();
    expect(w.objekte.kisten).toHaveLength(0);
    expect(t.items[2]).toBe(1);
    expect(w.projectiles).toEqual([p]);
    expect(p!.x / SUB_ONE).toBeGreaterThan(850);
  });

  it('die Bot-Bewertung rechnet den Durchflug als Gewinn, ohne die Kiste anzufassen', () => {
    const w = welt([200, 1400]);
    kiste(w, 800, BODEN - 200, [ITEM], 'schwebe');
    const [p] = fire(w.tanks[0]!, WEAPONS[0]!);
    p!.x = 700 * SUB_ONE;
    p!.y = (BODEN - 208) * SUB_ONE;
    p!.vx = 5 * SUB_ONE;
    p!.vy = 0;
    p!.gravity = false;
    p!.windproof = true;
    const durch: number[] = [];
    for (let i = 0; i < 40; i++) stepProjectile(p!, w.terrain, w.tanks, 0, w.objekte, durch);
    expect(durch).toEqual([w.objekte.kisten[0]!.id]);
    expect(w.objekte.kisten).toHaveLength(1);
  });

  it('eine Explosion holt die Kiste für den Schützen, die Explosion eines Wracks nicht', () => {
    const w = welt([200, 1400]);
    kiste(w, 800, BODEN, [ITEM]);
    w.explodeAt({ radius: 20, damage: 10, terrain: 'none' }, 800, BODEN + 30, { wreck: 1 });
    expect(w.objekte.kisten).toHaveLength(1);
    w.explodeAt({ radius: 20, damage: 10, terrain: 'none' }, 800, BODEN - 40, { shooter: 1 });
    expect(w.objekte.kisten).toHaveLength(1); // zu weit weg
    w.explodeAt({ radius: 20, damage: 10, terrain: 'none' }, 800, BODEN + 10, { shooter: 1 });
    expect(w.objekte.kisten).toHaveLength(0);
    expect(w.tanks[1]!.items[2]).toBe(1);
  });

  it('ein Geschoss schlägt an der Boden-Kiste auf', () => {
    const w = welt([200]);
    kiste(w, 800, BODEN - 200, [ITEM]);
    const [p] = fire(createTank(0, 0, 100, eben()), WEAPONS[0]!);
    p!.x = 700 * SUB_ONE;
    p!.y = (BODEN - 208) * SUB_ONE;
    p!.vx = 5 * SUB_ONE;
    p!.vy = 0;
    p!.gravity = false;
    p!.windproof = true;
    let r = stepProjectile(p!, w.terrain, w.tanks, 0, w.objekte);
    for (let i = 0; i < 100 && r.kind === 'fly'; i++) {
      r = stepProjectile(p!, w.terrain, w.tanks, 0, w.objekte);
    }
    expect(r.kind).toBe('hit');
    if (r.kind === 'hit') {
      expect(r.x).toBeGreaterThanOrEqual(791);
      expect(r.x).toBeLessThanOrEqual(792);
      expect(r.tank).toBe(false);
    }
  });

  it('bei „Alle Waffen“ bringt eine Waffe nichts, Items und Rüstung schon', () => {
    const w = welt([200, 1400]);
    const t = w.tanks[0]!;
    t.unbegrenzt = true;
    t.waffen = [];
    kiste(w, 800, BODEN, [WAFFE, ITEM]);
    w.explodeAt({ radius: 20, damage: 0, terrain: 'none' }, 800, BODEN - 5, { shooter: 0 });
    expect(t.waffen).toEqual([]);
    expect(t.items[2]).toBe(1);
  });
});

describe('Kisten: Anzeige, Speichern, Game Creator', () => {
  it('Kisten-Inhalt erscheint als Text neben dem Panzer', () => {
    const w = welt([200]);
    const z = new SchadenZahlen({ world: w, turn: 1, round: 1 } as Match);
    z.kiste(0, [WAFFE, ITEM, RUESTUNG]);
    expect(z.sichtbar().map((s) => [s.text, s.reihe])).toEqual([
      [kistenText(WAFFE), 0],
      [kistenText(ITEM), 1],
      [kistenText(RUESTUNG), 2],
    ]);
    expect(kistenText(WAFFE)).toBe(`+${WEAPONS[3]!.name}`);
    expect(kistenText(RUESTUNG)).toBe(`+${KISTE_RUESTUNG} RÜSTUNG`);
  });

  it('Speichern und Laden behält die Kisten samt Inhalt', () => {
    const m = Match.create(
      3,
      [
        { team: 0, col: 300 },
        { team: 1, col: 1300 },
      ],
      {
        objekte: { kisten: true },
      },
    );
    const k = kiste(m.world, 800, 400, [WAFFE, RUESTUNG], 'schwebe');
    const n = loadMatch(JSON.parse(JSON.stringify(saveMatch(m))));
    expect(n.world.objekte.kisten).toEqual(m.world.objekte.kisten);
    expect(n.hash()).toBe(m.hash());
    k.y += 256;
    expect(n.hash()).not.toBe(m.hash());
    expect(KISTE_H).toBeGreaterThan(0);
  });

  it('Game Creator: KISTEN an/aus, Standard an, alte Einstellungen bekommen an', () => {
    const e = standardEinstellungen();
    expect(e.kisten).toBe(true);
    expect(matchAus(e, 1).world.objekte.optionen.kisten).toBe(true);
    const alt: Partial<typeof e> = { ...e };
    delete alt.kisten;
    expect(bereinigen(alt).kisten).toBe(true);
    const zeile = creatorLayout(e).zeilen.find((z) => z.feld === 'kisten');
    expect(zeile?.wert).toBe('AN');
    const c = new Creator(e);
    c.klick('kisten:+');
    expect(c.e.kisten).toBe(false);
  });
});

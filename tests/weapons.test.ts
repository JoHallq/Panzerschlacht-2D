import { describe, expect, it } from 'vitest';
import { fire, impactDamage } from '../src/sim/projectile';
import { Rng } from '../src/sim/rng';
import { createTank, tankCol, tankFoot } from '../src/sim/tank';
import { DIRT, ROCK, ROCK_H, Terrain } from '../src/sim/terrain';
import { FAR_DISTANCE, WEAPONS, waffeNamens } from '../src/sim/weapons';
import { World } from '../src/sim/world';

const B = 1600;
const H = 900;
const BODEN = 700;
const [KNALLERBSE, DREIERPACK, HUEPFER, BEULE, ERBSENPISTOLE] = [
  'Knallerbse',
  'Dreierpack',
  'Hüpfer',
  'Beule',
  'Erbsenpistole',
].map(waffeNamens);

function eben(): Terrain {
  const t = new Terrain(B, H);
  for (let x = 0; x < B; x++) {
    for (let y = BODEN; y < H; y++) t.mask[y * B + x] = y >= H - ROCK_H ? ROCK : DIRT;
  }
  return t;
}

function welt(cols: number[], wind = 0): World {
  const terrain = eben();
  const w = new World(
    1,
    terrain,
    cols.map((c, i) => createTank(i, i, c, terrain)),
    new Rng(5),
  );
  w.wind = wind;
  return w;
}

/** Schuss mit Waffe weaponId; zählt die Explosionen bis zur Ruhe. */
function schuss(w: World, weaponId: number, angle: number, power: number): number {
  w.step([{ tankId: 0, move: 0, angle, power, weaponId, confirm: true }]);
  const gesehen = new Set(w.explosions);
  for (let i = 0; i < 5000 && !w.isQuiet(); i++) {
    w.step();
    for (const e of w.explosions) gesehen.add(e);
  }
  expect(w.isQuiet()).toBe(true);
  return gesehen.size;
}

function ende(spur: number[]): { x: number; y: number } {
  return { x: spur[spur.length - 2]!, y: spur[spur.length - 1]! };
}

describe('Waffendaten', () => {
  it('die id ist der Index, Namen sind eindeutig, die Knallerbse ist die erste', () => {
    WEAPONS.forEach((w, i) => expect(w.id).toBe(i));
    expect(new Set(WEAPONS.map((w) => w.name)).size).toBe(WEAPONS.length);
    expect(WEAPONS[0]!.name).toBe('Knallerbse');
  });

  it('die Waffe kommt aus der Eingabe, ungültige Werte werden begrenzt', () => {
    const w = welt([200]);
    w.step([{ tankId: 0, move: 0, angle: 450, power: 50, weaponId: 3 }]);
    expect(w.tanks[0]!.weapon).toBe(3);
    w.step([{ tankId: 0, move: 0, angle: 450, power: 50, weaponId: 99 }]);
    expect(w.tanks[0]!.weapon).toBe(WEAPONS.length - 1);
    w.step([{ tankId: 0, move: 0, angle: 450, power: 50 }]);
    expect(w.tanks[0]!.weapon).toBe(WEAPONS.length - 1);
  });
});

describe('Knallerbse', () => {
  it('ein Projektil, eine Explosion, ein Krater mit ihrem Radius', () => {
    const w = welt([200]);
    expect(schuss(w, KNALLERBSE!.id, 450, 60)).toBe(1);
    const e = ende(w.trails.get(0)![0]!);
    expect(w.terrain.surfaceY(e.x)).toBeGreaterThan(BODEN + KNALLERBSE!.radius / 2);
    expect(w.terrain.surfaceY(e.x + KNALLERBSE!.radius + 2)).toBe(BODEN);
  });
});

describe('Dreierpack', () => {
  it('drei Projektile im Fächer; bei 45° landen die beiden äußeren am selben Punkt', () => {
    const w = welt([200]);
    // der Krater der ersten Kugel ist breiter als der Fächer: die anderen fallen hinein
    expect(schuss(w, DREIERPACK!.id, 450, 60)).toBe(3);
    const spuren = w.trails.get(0)!;
    expect(spuren.length).toBe(3);
    const [links, mitte, rechts] = spuren.map((s) => ende(s).x);
    // Start 13 px über dem Boden: nicht pixelgenau, aber innerhalb des Explosionsradius
    // (die späteren fallen in den Krater der ersten, daher etwas mehr)
    expect(Math.abs(links! - rechts!)).toBeLessThan(1.5 * DREIERPACK!.radius);
    // alle drei landen eng beieinander
    expect(Math.abs(mitte! - links!)).toBeLessThan(1.5 * DREIERPACK!.radius);
  });

  it(`Schaden steigt mit der Flugweite von ${DREIERPACK!.damage} auf ${DREIERPACK!.damageFar}`, () => {
    const w = welt([200]);
    const t = w.tanks[0]!;
    t.angle = 450;
    const p = fire(t, DREIERPACK!)[0]!;
    expect(impactDamage(p, p.startX)).toBe(8);
    expect(impactDamage(p, p.startX + FAR_DISTANCE / 2)).toBe(14);
    expect(impactDamage(p, p.startX - FAR_DISTANCE)).toBe(20);
    expect(impactDamage(p, p.startX + 2 * FAR_DISTANCE)).toBe(20);
  });
});

describe('Hüpfer', () => {
  it('prallt einmal harmlos ab und explodiert beim nächsten Bodenkontakt', () => {
    const w = welt([200]);
    w.step([{ tankId: 0, move: 0, angle: 450, power: 50, weaponId: HUEPFER!.id, confirm: true }]);
    const p = w.projectiles[0]!;
    let abprallX = -1;
    let explosionen = 0;
    for (let i = 0; i < 5000 && !w.isQuiet(); i++) {
      const vorher = p.bouncesLeft;
      const anzahl = w.explosions.length;
      w.step();
      if (vorher === 1 && p.bouncesLeft === 0) abprallX = Math.floor(p.x / 4096);
      if (w.explosions.length > anzahl) explosionen++;
    }
    expect(abprallX).toBeGreaterThan(0);
    expect(explosionen).toBe(1);
    // am Abprallpunkt kein Krater
    expect(w.terrain.surfaceY(abprallX)).toBe(BODEN);
    const e = ende(w.trails.get(0)![0]!);
    expect(e.x).toBeGreaterThan(abprallX + 2 * HUEPFER!.radius);
    expect(w.terrain.surfaceY(e.x)).toBeGreaterThan(BODEN);
  });
});

describe('Beule', () => {
  it('schüttet einen Hügel auf, statt einen Krater zu sprengen', () => {
    const w = welt([200]);
    schuss(w, BEULE!.id, 450, 60);
    const e = ende(w.trails.get(0)![0]!);
    expect(w.terrain.surfaceY(e.x)).toBeLessThan(BODEN - BEULE!.radius / 2);
    expect(w.terrain.surfaceY(e.x + BEULE!.radius + 3)).toBe(BODEN);
  });

  it('schadet dem Panzer darin, der Panzer wird nicht verschüttet', () => {
    const probe = welt([200]);
    schuss(probe, BEULE!.id, 450, 60);
    const ziel = ende(probe.trails.get(0)![0]!).x;
    const w = welt([200, ziel]);
    schuss(w, BEULE!.id, 450, 60);
    const gegner = w.tanks[1]!;
    expect(gegner.hp).toBe(200 - BEULE!.damage);
    expect(tankFoot(gegner)).toBeLessThan(BODEN);
    expect(w.terrain.isSolid(tankCol(gegner), tankFoot(gegner) - 1)).toBe(false);
    expect(tankFoot(gegner)).toBe(w.terrain.surfaceY(tankCol(gegner)));
  });
});

describe('Erbsenpistole', () => {
  it('drei gerade Schüsse nacheinander, ohne Schwerkraft und windfest, Gelände bleibt heil', () => {
    const w = welt([200, 600], 20);
    const version = w.terrain.version;
    expect(schuss(w, ERBSENPISTOLE!.id, 0, 10)).toBe(3);
    const spuren = w.trails.get(0)!;
    expect(spuren.length).toBe(3);
    for (const s of spuren) {
      const ys = s.filter((_, i) => i % 2 === 1);
      expect(Math.max(...ys) - Math.min(...ys)).toBeLessThanOrEqual(1);
    }
    expect(w.tanks[1]!.hp).toBe(200 - 3 * ERBSENPISTOLE!.damage);
    expect(w.terrain.version).toBe(version);
  });

  it('feuert als Salve: die Projektile starten nacheinander', () => {
    const w = welt([200]);
    w.step([
      { tankId: 0, move: 0, angle: 300, power: 50, weaponId: ERBSENPISTOLE!.id, confirm: true },
    ]);
    const waits = w.projectiles.map((p) => p.wait);
    expect(waits[0]).toBe(0);
    expect(waits[1]! - waits[0]!).toBe(ERBSENPISTOLE!.interval - 1);
    expect(waits[2]! - waits[1]!).toBe(ERBSENPISTOLE!.interval);
  });

  it('verschwindet, wenn sie das Feld verlässt', () => {
    const w = welt([200]);
    expect(schuss(w, ERBSENPISTOLE!.id, 900, 50)).toBe(0);
    expect(w.projectiles.length).toBe(0);
  });
});

describe('Direkter Treffer am Panzer (2.0)', () => {
  /** Lässt ein Geschoss der Waffe senkrecht auf Panzer 1 fallen; zählt danach festen Boden um ihn. */
  function fallAufPanzer(weaponId: number): { boden: number; vorher: number; hp: number } {
    const w = welt([200, 800]);
    const ziel = w.tanks[1]!;
    const col = tankCol(ziel);
    const zaehle = (): number => {
      let n = 0;
      for (let x = col - 40; x <= col + 40; x++)
        for (let y = BODEN - 40; y < BODEN + 40; y++) if (w.terrain.isSolid(x, y)) n++;
      return n;
    };
    const vorher = zaehle();
    const [p] = fire(w.tanks[0]!, WEAPONS[weaponId]!);
    p!.x = col * 4096;
    p!.y = (tankFoot(ziel) - 60) * 4096;
    p!.vx = 0;
    p!.vy = 0;
    p!.leftOwner = true;
    w.projectiles.push(p!);
    for (let i = 0; i < 5000 && !w.isQuiet(); i++) w.step();
    return { boden: zaehle(), vorher, hp: ziel.maxHp - ziel.hp };
  }

  it('Sprengwaffen sind die Hüpfer und die Ananas-Granaten', () => {
    expect(WEAPONS.filter((w) => w.blastOnTank).map((w) => w.name)).toEqual([
      'Hüpfer',
      'Dreisprung',
      'Gummiknall',
      'Flummi-Finale',
      'Ananas',
      'Ananas-Trio',
      'Obstsalat',
      'Ananasregen',
    ]);
  });

  it('Knallerbse und Dreierpack: Schaden ja, Krater nein', () => {
    for (const id of [KNALLERBSE!.id, DREIERPACK!.id]) {
      const r = fallAufPanzer(id);
      expect(r.hp).toBeGreaterThan(0);
      expect(r.boden).toBe(r.vorher);
    }
  });

  it('der Hüpfer sprengt auch am Panzer einen Krater', () => {
    const r = fallAufPanzer(HUEPFER!.id);
    expect(r.hp).toBe(HUEPFER!.damage);
    expect(r.boden).toBeLessThan(r.vorher);
  });

  it('die Beule baut auch am Panzer auf', () => {
    const r = fallAufPanzer(BEULE!.id);
    expect(r.hp).toBe(BEULE!.damage);
    expect(r.boden).toBeGreaterThan(r.vorher);
  });
});

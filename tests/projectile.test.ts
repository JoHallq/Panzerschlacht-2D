import { describe, expect, it } from 'vitest';
import { WEAPONS } from '../src/sim/weapons';
import { GRAVITY, WALL_ABOVE, damageAt, distanceToTank, muzzle } from '../src/sim/projectile';
import { Rng } from '../src/sim/rng';
import { createTank, tankCol, tankFoot } from '../src/sim/tank';
import { DIRT, ROCK, ROCK_H, Terrain } from '../src/sim/terrain';
import { World, type Input } from '../src/sim/world';
import { FP_ONE } from '../src/sim/fixed';

/** Der Standardschuss ist die Knallerbse (Waffe 0). */
const KNALLERBSE = WEAPONS[0]!;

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

/** Welt auf ebenem Boden mit Panzern an den Spalten cols, ohne Wind. */
function welt(cols: number[], wind = 0): World {
  const terrain = eben();
  const tanks = cols.map((c, i) => createTank(i, i, c, terrain));
  const w = new World(1, terrain, tanks, new Rng(7));
  w.wind = wind;
  return w;
}

/** Feuert mit Panzer id (Winkel in Zehntelgrad) und rechnet, bis alles ruht. */
function schuss(w: World, id: number, angle: number, power: number): void {
  const inputs: Input[] = [{ tankId: id, move: 0, angle, power, confirm: true }];
  w.step(inputs);
  expect(w.projectiles.length).toBe(1);
  for (let i = 0; i < 5000 && !w.isQuiet(); i++) w.step();
  expect(w.isQuiet()).toBe(true);
}

function letzteExplosion(w: World): { x: number; y: number } {
  const trail = w.trails.get(0)![0]!;
  return { x: trail[trail.length - 2]!, y: trail[trail.length - 1]! };
}

describe('Schuss und Flugbahn', () => {
  it('startet an der Mündung, beim Zielen nach rechts rechts vom Turm', () => {
    const w = welt([400]);
    const t = w.tanks[0]!;
    t.angle = 0;
    const m = muzzle(t);
    expect(Math.floor(m.x / FP_ONE)).toBe(400 + 15);
    expect(Math.round(m.y / FP_ONE)).toBe(BODEN - 13);
  });

  it('fliegt ohne Wind bei 45° etwa so weit, wie die Wurfparabel sagt', () => {
    const w = welt([200]);
    schuss(w, 0, 450, 60);
    const e = letzteExplosion(w);
    // v = 60 · 516 / 4096 px/Tick, g = GRAVITY / 4096 px/Tick², Weite v²/g, Start 13 px über dem Boden
    const v = (60 * 516) / 4096;
    const g = GRAVITY / 4096;
    // Start 13 px über dem Boden und ganze Ticks: ein paar Prozent Abweichung sind normal
    expect(Math.abs(e.x - (200 + 11 + (v * v) / g))).toBeLessThan(40);
    expect(e.y).toBeGreaterThanOrEqual(BODEN);
  });

  it('fliegt nach links spiegelbildlich', () => {
    const r = welt([800]);
    schuss(r, 0, 450, 50);
    const l = welt([800]);
    schuss(l, 0, 1350, 50);
    const xr = letzteExplosion(r).x;
    const xl = letzteExplosion(l).x;
    expect(Math.abs(xr - 800 - (800 - xl))).toBeLessThanOrEqual(2);
  });

  it('Rückenwind trägt weiter, Gegenwind weniger weit', () => {
    const weite = (wind: number): number => {
      const w = welt([200], wind);
      schuss(w, 0, 450, 60);
      return letzteExplosion(w).x;
    };
    expect(weite(15)).toBeGreaterThan(weite(0) + 30);
    expect(weite(-15)).toBeLessThan(weite(0) - 30);
  });

  it('sprengt einen Krater, der zum Radius passt', () => {
    const w = welt([200]);
    schuss(w, 0, 450, 60);
    const e = letzteExplosion(w);
    const r = KNALLERBSE.radius;
    const t = w.terrain;
    // ebener Boden: der Krater ist nach dem Nachrutschen eine Mulde mit Breite 2r
    expect(t.surfaceY(e.x)).toBeGreaterThan(BODEN + r / 2);
    expect(t.surfaceY(e.x - r - 2)).toBe(BODEN);
    expect(t.surfaceY(e.x + r + 2)).toBe(BODEN);
    expect(t.surfaceY(e.x - r + 4)).toBeGreaterThan(BODEN);
    expect(t.surfaceY(e.x + r - 4)).toBeGreaterThan(BODEN);
  });

  it('kann den Gegner treffen, ein Volltreffer macht vollen Schaden', () => {
    // passende Kraft suchen, wie ein Spieler, der nachjustiert
    let besterSchaden = 0;
    for (let power = 20; power <= 100; power++) {
      const w = welt([200, 1000]);
      schuss(w, 0, 450, power);
      besterSchaden = Math.max(besterSchaden, w.tanks[1]!.maxHp - w.tanks[1]!.hp);
      expect(w.tanks[0]!.hp).toBe(w.tanks[0]!.maxHp);
    }
    expect(besterSchaden).toBe(KNALLERBSE.damage);
  });

  it('trifft sich selbst, wenn man senkrecht nach oben schießt (Eigenschaden)', () => {
    const w = welt([400]);
    schuss(w, 0, 900, 40);
    expect(w.tanks[0]!.hp).toBe(w.tanks[0]!.maxHp - KNALLERBSE.damage);
  });

  it('prallt unten an der Wand am Rand ab und landet wieder im Feld', () => {
    const w = welt([150]);
    schuss(w, 0, 1700, 80);
    const trail = w.trails.get(0)![0]!;
    const xs = trail.filter((_, i) => i % 2 === 0);
    expect(Math.min(...xs)).toBeGreaterThanOrEqual(0);
    expect(w.explosions.length + (w.terrain.surfaceY(30) > BODEN ? 1 : 0)).toBeGreaterThan(0);
    expect(xs[xs.length - 1]!).toBeGreaterThan(0);
  });

  it('meldet den Abpraller an der Wand, damit sie aufleuchten kann', () => {
    const w = welt([150]);
    w.step([{ tankId: 0, move: 0, angle: 1700, power: 80, confirm: true }]);
    let blitz: { side: number; y: number } | undefined;
    for (let i = 0; i < 2000 && !w.isQuiet() && !blitz; i++) {
      w.step();
      blitz = w.wallFlashes[0];
    }
    expect(blitz?.side).toBe(-1);
    expect(blitz!.y).toBeGreaterThanOrEqual(BODEN - WALL_ABOVE);
    expect(blitz!.y).toBeLessThan(BODEN);
    // nach kurzer Zeit ist das Leuchten vorbei
    for (let i = 0; i < 60; i++) w.step();
    expect(w.wallFlashes.length).toBe(0);
  });

  it(`fliegt über die Wand hinaus, wenn er höher als ${WALL_ABOVE} px über dem Gelände ist`, () => {
    const w = welt([150]);
    const vorher = w.terrain.version;
    schuss(w, 0, 1350, 100);
    const trail = w.trails.get(0)![0]!;
    expect(trail[trail.length - 2]!).toBeLessThan(0);
    expect(w.terrain.version).toBe(vorher);
  });

  it('die Spur bleibt nach dem Aufschlag stehen und wird erst beim nächsten Schuss ersetzt', () => {
    const w = welt([200]);
    schuss(w, 0, 450, 60);
    const erste = w.trails.get(0)!;
    expect(erste[0]!.length).toBeGreaterThan(20);
    for (let i = 0; i < 300; i++) w.step();
    expect(w.trails.get(0)).toBe(erste);
    schuss(w, 0, 600, 40);
    expect(w.trails.get(0)).not.toBe(erste);
  });

  it('feuert nicht, solange noch ein Geschoss fliegt', () => {
    const w = welt([200]);
    w.step([{ tankId: 0, move: 0, angle: 450, power: 60, confirm: true }]);
    w.step([{ tankId: 0, move: 0, angle: 450, power: 60, confirm: true }]);
    expect(w.projectiles.length).toBe(1);
  });

  it('gleiche Eingaben ergeben dieselbe Prüfsumme, auch mit Wind', () => {
    const lauf = (): number => {
      const w = World.create(99, [
        { team: 0, col: 130 },
        { team: 1, col: 1470 },
      ]);
      w.step([{ tankId: 0, move: 0, angle: 520, power: 77, confirm: true }]);
      for (let i = 0; i < 600; i++) w.step();
      return w.hash();
    };
    expect(lauf()).toBe(lauf());
  });
});

describe('Schaden', () => {
  it('voller Schaden, sobald die Explosion die Trefferfläche erreicht, sonst keiner', () => {
    expect(damageAt({ radius: 30, damage: 35, terrain: 'destroy' }, 0)).toBe(35);
    expect(damageAt({ radius: 30, damage: 35, terrain: 'destroy' }, 15)).toBe(35);
    expect(damageAt({ radius: 30, damage: 35, terrain: 'destroy' }, 29)).toBe(35);
    expect(damageAt({ radius: 30, damage: 35, terrain: 'destroy' }, 30)).toBe(0);
  });

  it('misst den Abstand bis zur Trefferfläche, nicht bis zur Mitte', () => {
    const w = welt([400]);
    const t = w.tanks[0]!;
    expect(distanceToTank(t, tankCol(t), tankFoot(t) - 5)).toBe(0);
    expect(distanceToTank(t, tankCol(t) + 13 + 10, tankFoot(t) - 5)).toBe(10);
  });
});

import { describe, expect, it } from 'vitest';
import { FP_ONE, toFp } from '../src/sim/fixed';
import { CLIMB_OHNE, CLIMB_VOLL } from '../src/sim/techtree';
import {
  CLIMB_DEFAULT,
  DRIVE_SPEED,
  FUEL_MAX,
  applyGravity,
  createTank,
  drive,
  isSupported,
  refuel,
  takeDamage,
  tankCol,
  tankFoot,
  type Tank,
} from '../src/sim/tank';
import { DIRT, ROCK, ROCK_H, Terrain } from '../src/sim/terrain';
import { World } from '../src/sim/world';
import { Rng } from '../src/sim/rng';

const B = 800;
const H = 500;

/** Testgelände aus einer Höhenfunktion: top(x) ist die oberste Erdzeile der Spalte x. */
function gelaende(top: (x: number) => number): Terrain {
  const t = new Terrain(B, H);
  for (let x = 0; x < B; x++) {
    for (let y = Math.max(0, Math.round(top(x))); y < H; y++) {
      t.mask[y * B + x] = y >= H - ROCK_H ? ROCK : DIRT;
    }
  }
  return t;
}

/** Ebene bis x0, danach eine Rampe mit dem Winkel grad nach oben. */
function rampe(x0: number, grad: number): Terrain {
  const tan = Math.tan((grad * Math.PI) / 180);
  return gelaende((x) => (x < x0 ? 300 : Math.max(40, 300 - (x - x0) * tan)));
}

/** Fährt, bis sich nichts mehr bewegt oder n Ticks vorbei sind. */
function fahre(t: Tank, terrain: Terrain, dir: number, n = 2000): void {
  for (let i = 0; i < n; i++) {
    const bewegt = drive(t, terrain, dir);
    applyGravity(t, terrain);
    if (!bewegt && t.vy === 0) break;
  }
}

describe('Panzer stehen und fahren', () => {
  it('steht nach dem Erzeugen auf der Oberfläche', () => {
    const terrain = gelaende(() => 300);
    const t = createTank(0, 0, 100, terrain);
    expect(tankFoot(t)).toBe(300);
    expect(isSupported(t, terrain)).toBe(true);
    expect(terrain.isSolid(tankCol(t), tankFoot(t) - 1)).toBe(false);
    expect(t.tilt).toBe(0);
  });

  it('fährt auf ebenem Boden und verbraucht Treibstoff', () => {
    const terrain = gelaende(() => 300);
    const t = createTank(0, 0, 100, terrain);
    const x0 = t.x;
    for (let i = 0; i < 10; i++) expect(drive(t, terrain, 1)).toBe(true);
    expect(t.x - x0).toBe(10 * DRIVE_SPEED);
    expect(t.fuel).toBe(FUEL_MAX - 10 * DRIVE_SPEED);
    expect(tankFoot(t)).toBe(300);
    for (let i = 0; i < 10; i++) drive(t, terrain, -1);
    expect(t.x).toBe(x0);
  });

  it('bleibt stehen, wenn der Treibstoff leer ist, und fährt nach dem Auftanken weiter', () => {
    const terrain = gelaende(() => 300);
    const t = createTank(0, 0, 100, terrain);
    const x0 = t.x;
    fahre(t, terrain, 1);
    expect(t.fuel).toBe(0);
    // genau FUEL_MAX Festkomma weit, also 150 Pixel
    expect(t.x - x0).toBe(FUEL_MAX);
    expect(drive(t, terrain, 1)).toBe(false);
    refuel(t);
    expect(drive(t, terrain, 1)).toBe(true);
  });

  it('fährt einen 30°-Hang hinauf und neigt sich dabei', () => {
    const terrain = rampe(200, 30);
    const t = createTank(0, 0, 150, terrain);
    fahre(t, terrain, 1);
    expect(tankCol(t)).toBeGreaterThan(260);
    expect(tankFoot(t)).toBeLessThan(270);
    expect(t.tilt).toBeGreaterThan(250);
    expect(t.tilt).toBeLessThan(350);
  });

  it(`kommt einen 55°-Hang nicht hinauf (Grenze ${CLIMB_DEFAULT / 10}°)`, () => {
    const terrain = rampe(200, 55);
    const t = createTank(0, 0, 150, terrain);
    fahre(t, terrain, 1);
    expect(tankCol(t)).toBeLessThan(205);
    expect(tankFoot(t)).toBeGreaterThanOrEqual(296);
    // Treibstoff bleibt übrig, weil er an der Wand steht
    expect(t.fuel).toBeGreaterThan(0);
  });

  it.each([
    [CLIMB_OHNE, 45, 48],
    [CLIMB_VOLL, 85, 87],
  ])('Grenze %i Zehntelgrad: %i° geht hinauf, %i° nicht', (grenze, geht, zuSteil) => {
    for (const grad of [geht - 5, geht - 1, geht]) {
      const hang = rampe(200, grad);
      const t = createTank(0, 0, 150, hang);
      t.maxClimb = grenze;
      fahre(t, hang, 1);
      expect(tankFoot(t), `${grad}°`).toBeLessThan(260);
    }
    const wand = rampe(200, zuSteil);
    const t = createTank(0, 0, 150, wand);
    t.maxClimb = grenze;
    fahre(t, wand, 1);
    expect(tankFoot(t)).toBeGreaterThanOrEqual(285);
  });

  it('fährt bergab, ohne abzuheben', () => {
    const terrain = gelaende((x) => (x < 200 ? 200 : Math.min(300, 200 + (x - 200) * 0.7)));
    const t = createTank(0, 0, 180, terrain);
    for (let i = 0; i < 120; i++) {
      drive(t, terrain, 1);
      expect(applyGravity(t, terrain)).toBe(false);
      expect(isSupported(t, terrain)).toBe(true);
    }
  });

  it('bleibt am Kartenrand stehen', () => {
    const terrain = gelaende(() => 300);
    const t = createTank(0, 0, 30, terrain);
    fahre(t, terrain, -1);
    expect(tankCol(t)).toBe(14);
  });
});

describe('Panzer fallen', () => {
  it('fällt in einen Krater unter sich, landet und nimmt keinen Schaden', () => {
    const terrain = gelaende(() => 300);
    const t = createTank(0, 0, 400, terrain);
    terrain.carve(400, 300, 30);
    expect(isSupported(t, terrain)).toBe(false);
    let ticks = 0;
    while (applyGravity(t, terrain) && t.vy !== 0) ticks++;
    expect(ticks).toBeGreaterThan(3);
    expect(tankFoot(t)).toBe(331);
    expect(isSupported(t, terrain)).toBe(true);
    expect(t.vy).toBe(0);
    expect(t.hp).toBe(t.maxHp);
  });

  it('fährt nicht, solange er fällt', () => {
    const terrain = gelaende(() => 300);
    const t = createTank(0, 0, 400, terrain);
    terrain.carve(400, 320, 60);
    applyGravity(t, terrain);
    expect(t.vy).toBeGreaterThan(0);
    const x = t.x;
    expect(drive(t, terrain, 1)).toBe(false);
    expect(t.x).toBe(x);
  });

  it('fällt mit, wenn die Erde unter ihm nachrutscht', () => {
    const terrain = gelaende(() => 300);
    const t = createTank(0, 0, 400, terrain);
    // Krater tief unter dem Panzer: die Decke rutscht nach, der Panzer sinkt mit
    terrain.carve(400, 340, 20);
    for (let i = 0; i < 200; i++) {
      terrain.settle();
      applyGravity(t, terrain);
    }
    expect(terrain.isSettled()).toBe(true);
    expect(tankFoot(t)).toBe(300 + 41);
    expect(isSupported(t, terrain)).toBe(true);
  });

  it('fällt nie durch den Fels am Boden', () => {
    const terrain = gelaende(() => 300);
    const t = createTank(0, 0, 400, terrain);
    for (let y = 0; y < H - ROCK_H; y++) terrain.mask[y * B + 400] = 0;
    for (let i = 0; i < 500; i++) applyGravity(t, terrain);
    expect(tankFoot(t)).toBe(H - ROCK_H);
  });
});

describe('World', () => {
  const aufbau = [
    { team: 0, col: 128 },
    { team: 1, col: 1472 },
  ];

  it('gleicher Seed und gleiche Eingaben ergeben dieselbe Prüfsumme', () => {
    const lauf = (): number => {
      const w = World.create(2026, aufbau);
      for (let i = 0; i < 300; i++) {
        if (i === 50) w.terrain.carve(1472, w.terrain.surfaceY(1472) + 10, 40);
        w.step([
          { tankId: 0, move: i < 200 ? 1 : -1, angle: 450 + i, power: 70 },
          { tankId: 1, move: 0, angle: 1350, power: 60 },
        ]);
      }
      return w.hash();
    };
    expect(lauf()).toBe(lauf());
  });

  it('übernimmt Winkel und Kraft aus der Eingabe, auf gültige Werte begrenzt', () => {
    const w = World.create(1, aufbau);
    w.step([{ tankId: 0, move: 0, angle: -10, power: 150 }]);
    expect(w.tanks[0]!.angle).toBe(3590);
    expect(w.tanks[0]!.power).toBe(100);
  });

  it('ist nach dem Start ruhig und nach einem Krater erst, wenn alles liegt', () => {
    const w = World.create(5, aufbau);
    expect(w.isQuiet()).toBe(true);
    const t = w.tanks[0]!;
    w.terrain.carve(tankCol(t), tankFoot(t) + 30, 35);
    w.step();
    expect(w.isQuiet()).toBe(false);
    let n = 0;
    while (!w.isQuiet() && n < 1000) {
      w.step();
      n++;
    }
    expect(w.isQuiet()).toBe(true);
    expect(isSupported(t, w.terrain)).toBe(true);
    expect(t.y % FP_ONE).toBe(0);
    expect(t.y).toBeGreaterThan(toFp(0));
  });
});

describe('Panzer werden nie verschüttet', () => {
  function flach(): World {
    const terrain = gelaende(() => 300);
    const tanks = [createTank(0, 0, 400, terrain)];
    return new World(1, terrain, tanks, new Rng(1));
  }

  it('Erde, die auf einem Panzer landet, setzt ihn nach oben', () => {
    const w = flach();
    const t = w.tanks[0]!;
    // Erdklumpen in der Luft über dem Panzer: er fällt herunter und landet auf ihm
    w.terrain.fill(400, 150, 25);
    for (let i = 0; i < 600 && !w.isQuiet(); i++) w.step();
    expect(w.isQuiet()).toBe(true);
    expect(tankFoot(t)).toBe(w.terrain.surfaceY(400));
    expect(tankFoot(t)).toBeLessThan(300);
    expect(w.terrain.isSolid(tankCol(t), tankFoot(t) - 1)).toBe(false);
    expect(t.hp).toBe(t.maxHp);
  });

  it('aufgeschüttete Erde direkt am Panzer hebt ihn sofort hoch', () => {
    const w = flach();
    const t = w.tanks[0]!;
    w.terrain.fill(400, 300, 20);
    w.step();
    expect(tankFoot(t)).toBe(280);
    expect(isSupported(t, w.terrain)).toBe(true);
  });
});

describe('Rüstung', () => {
  it('fängt Schaden vor den Leben ab', () => {
    const terrain = gelaende(() => 300);
    const t = createTank(0, 0, 400, terrain);
    expect(t.maxArmor).toBe(Math.floor((t.maxHp * 40) / 100));
    t.armor = 15;
    takeDamage(t, 10);
    expect(t.armor).toBe(5);
    expect(t.hp).toBe(200);
    takeDamage(t, 30);
    expect(t.armor).toBe(0);
    expect(t.hp).toBe(175);
    takeDamage(t, 500);
    expect(t.hp).toBe(0);
  });
});

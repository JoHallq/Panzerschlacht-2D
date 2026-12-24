import { describe, expect, it } from 'vitest';
import { ZIEL_RADIUS } from '../src/render/aim';
import { ITEM_ARTEN, SPRUNG_RADIUS, flugvorschau, nutzeItem, sprungPlatz } from '../src/sim/items';
import { SUB_ONE, fire, stepProjectile } from '../src/sim/projectile';
import { tankCol, tankFoot } from '../src/sim/tank';
import { Match } from '../src/sim/turn';
import { gibItem } from '../src/sim/vorrat';
import { waffeNamens } from '../src/sim/weapons';
import { World } from '../src/sim/world';

const AUFBAU = [
  { team: 0, col: 300 },
  { team: 1, col: 420 },
];
const [SCHILD, SPRUNG, REPARATUR, RADAR] = [0, 1, 2, 3];
const CAUSE = { shooter: 0 };

describe('Items: Reihenfolge', () => {
  it('Schild, Sprung, Reparatur, Radar; der Sprung reicht mindestens so weit wie der Zielkreis', () => {
    expect(ITEM_ARTEN).toEqual(['schild', 'sprung', 'reparatur', 'radar']);
    expect(SPRUNG_RADIUS).toBeGreaterThanOrEqual(ZIEL_RADIUS);
  });
});

describe('Item Schild', () => {
  it('lässt ein Geschoss abprallen, ohne Schild trifft es', () => {
    for (const schild of [false, true]) {
      const w = World.create(1, AUFBAU);
      const ziel = w.tanks[1]!;
      ziel.schild = schild;
      const p = fire(w.tanks[0]!, waffeNamens('Knallerbse'))[0]!;
      p.leftOwner = true;
      p.gravity = false;
      // von links in die Seite des Ziels fliegen
      p.x = (tankCol(ziel) - 40) * SUB_ONE;
      p.y = (tankFoot(ziel) - 12) * SUB_ONE;
      p.vx = 10 * SUB_ONE;
      p.vy = 0;
      let art = '';
      for (let i = 0; i < 20 && art !== 'hit'; i++)
        art = stepProjectile(p, w.terrain, w.tanks, 0).kind;
      if (!schild) {
        expect(art).toBe('hit');
        continue;
      }
      expect(art).toBe('fly');
      expect(p.vx).toBeLessThan(0);
      // und fliegt weg, ohne den Panzer später doch zu treffen
      for (let i = 0; i < 20; i++)
        expect(stepProjectile(p, w.terrain, w.tanks, 0).kind).toBe('fly');
      expect(p.x).toBeLessThan(tankCol(ziel) * SUB_ONE - 20 * SUB_ONE);
    }
  });

  it('prallt auch von oben ab (Wurf auf den Panzer)', () => {
    const w = World.create(1, AUFBAU);
    const ziel = w.tanks[1]!;
    ziel.schild = true;
    const p = fire(w.tanks[0]!, waffeNamens('Knallerbse'))[0]!;
    p.leftOwner = true;
    p.gravity = false;
    p.x = tankCol(ziel) * SUB_ONE;
    p.y = (tankFoot(ziel) - 40) * SUB_ONE;
    p.vx = 0;
    p.vy = 10 * SUB_ONE;
    for (let i = 0; i < 6; i++) stepProjectile(p, w.terrain, w.tanks, 0);
    expect(p.vy).toBeLessThan(0);
  });

  it('schluckt jeden Schaden', () => {
    const w = World.create(1, AUFBAU);
    const t = w.tanks[1]!;
    t.schild = true;
    w.hurt(t, 80, CAUSE);
    expect(t.hp).toBe(t.maxHp);
    t.schild = false;
    w.hurt(t, 80, CAUSE);
    expect(t.hp).toBe(t.maxHp - 80);
  });

  it('wirkt als Item und hält bis zum nächsten eigenen Zug', () => {
    const m = Match.create(2, AUFBAU, { items: true, turnSeconds: 20 });
    const ich = m.currentTank();
    const andere = m.world.tanks.find((t) => t.id !== ich.id)!;
    m.step([{ tankId: ich.id, move: 0, angle: 450, power: 50, item: SCHILD }]);
    expect(ich.schild).toBe(true);
    expect(ich.items[SCHILD]).toBe(0);
    // Zeit läuft ab, der andere ist dran: der Schild bleibt und schluckt Schaden
    for (let i = 0; i < 100000 && m.current !== andere.id; i++) m.step([]);
    expect(m.current).toBe(andere.id);
    expect(ich.schild).toBe(true);
    m.world.hurt(ich, 50, { shooter: andere.id });
    expect(ich.hp).toBe(ich.maxHp);
    // wieder der erste: der Schild ist weg
    for (let i = 0; i < 100000 && m.current !== ich.id; i++) m.step([]);
    expect(m.phase).toBe('plan');
    expect(ich.schild).toBe(false);
    m.world.hurt(ich, 50, { shooter: andere.id });
    expect(ich.hp).toBe(ich.maxHp - 50);
  });

  it('ein zweiter Schild verfällt nicht, solange einer wirkt', () => {
    const t = World.create(1, AUFBAU).tanks[0]!;
    gibItem(t, SCHILD, 2);
    const w = World.create(1, AUFBAU);
    expect(nutzeItem(t, SCHILD, w.terrain, w.tanks)).toBe(true);
    expect(nutzeItem(t, SCHILD, w.terrain, w.tanks)).toBe(false);
    expect(t.items[SCHILD]).toBe(1);
  });
});

describe('Item Sprung', () => {
  it('setzt den Panzer in den Zielkreis, ohne Schaden, ohne Treibstoff, ohne den Zug zu beenden', () => {
    const m = Match.create(2, AUFBAU, { items: true, turnSeconds: 20 });
    const t = m.currentTank();
    const col = tankCol(t) + (t.id === 0 ? 100 : -100);
    const boden = m.world.terrain.surfaceY(col);
    const fuel = t.fuel;
    const turn = m.turn;
    m.step([
      { tankId: t.id, move: 0, angle: 450, power: 50, item: SPRUNG, itemX: col, itemY: boden - 20 },
    ]);
    expect(t.items[SPRUNG]).toBe(0);
    expect(tankCol(t)).toBe(col);
    expect(t.fuel).toBe(fuel);
    expect(t.hp).toBe(t.maxHp);
    expect(m.phase).toBe('plan');
    expect(m.turn).toBe(turn);
    // aus der Luft fällt er auf den Boden, ohne Schaden
    for (let i = 0; i < 200 && !m.world.isQuiet(); i++) m.world.step();
    expect(tankFoot(t)).toBe(boden);
    expect(t.hp).toBe(t.maxHp);
  });

  it('ein Ziel außerhalb des Kreises, in der Luft ohne Boden darunter oder auf einem Panzer wirkt nicht', () => {
    const w = World.create(2, AUFBAU);
    const t = w.tanks[0]!;
    gibItem(t, SPRUNG);
    const x = tankCol(t);
    expect(nutzeItem(t, SPRUNG, w.terrain, w.tanks, { x: x + 400, y: 300 })).toBe(false);
    expect(nutzeItem(t, SPRUNG, w.terrain, w.tanks)).toBe(false);
    // auf den anderen Panzer
    const o = w.tanks[1]!;
    expect(sprungPlatz(w.terrain, t, w.tanks, tankCol(o), tankFoot(o) - 5)).toBeNull();
    expect(t.items[SPRUNG]).toBe(1);
    expect(tankCol(t)).toBe(x);
  });

  it('ein Ziel im Boden setzt den Panzer auf die Oberfläche', () => {
    const w = World.create(2, AUFBAU);
    const t = w.tanks[0]!;
    const col = tankCol(t) + 60;
    const platz = sprungPlatz(w.terrain, t, w.tanks, col, w.terrain.surfaceY(col) + 15);
    expect(platz).toEqual({ col, foot: w.terrain.surfaceY(col) });
  });
});

describe('Item Reparatur', () => {
  it('gibt die Hälfte der Leben zurück, nie über das Maximum', () => {
    const w = World.create(2, AUFBAU);
    const t = w.tanks[0]!;
    gibItem(t, REPARATUR, 3);
    t.hp = 20;
    expect(nutzeItem(t, REPARATUR, w.terrain, w.tanks)).toBe(true);
    expect(t.hp).toBe(120);
    t.hp = 150;
    expect(nutzeItem(t, REPARATUR, w.terrain, w.tanks)).toBe(true);
    expect(t.hp).toBe(200);
    // bei vollen Leben nichts, und das Stück bleibt
    expect(nutzeItem(t, REPARATUR, w.terrain, w.tanks)).toBe(false);
    expect(t.items[REPARATUR]).toBe(1);
  });

  it('zählt von den maximalen Leben (Leben ×2)', () => {
    const w = World.create(2, [{ ...AUFBAU[0]!, hp: 400 }, AUFBAU[1]!]);
    const t = w.tanks[0]!;
    gibItem(t, REPARATUR);
    t.hp = 10;
    nutzeItem(t, REPARATUR, w.terrain, w.tanks);
    expect(t.hp).toBe(210);
  });
});

describe('Item Radar', () => {
  it('zeigt die Flugbahn des nächsten Schusses, nur dieses eine Mal', () => {
    const w = World.create(2, AUFBAU);
    const t = w.tanks[0]!;
    gibItem(t, RADAR);
    expect(t.radar).toBe(false);
    expect(nutzeItem(t, RADAR, w.terrain, w.tanks)).toBe(true);
    expect(t.radar).toBe(true);
    expect(nutzeItem(t, RADAR, w.terrain, w.tanks)).toBe(false);
    t.angle = 520;
    t.power = 60;
    t.weapon = waffeNamens('Knallerbse').id;
    const bahnen = flugvorschau(w.terrain, w.tanks, w.wind, t);
    expect(bahnen).toHaveLength(1);
    const bahn = bahnen[0]!;
    expect(bahn.length).toBeGreaterThan(10);
    // der Schuss landet dort, wo die Vorschau endet
    expect(w.shoot(t)).toBe(true);
    expect(t.radar).toBe(false);
    for (let i = 0; i < 3000 && !w.isQuiet(); i++) w.step();
    const e = w.explosions[0]!;
    expect(Math.abs(e.x - bahn[bahn.length - 2]!)).toBeLessThanOrEqual(1);
    expect(Math.abs(e.y - bahn[bahn.length - 1]!)).toBeLessThanOrEqual(1);
  });

  it('die Vorschau verändert die Welt nicht', () => {
    const w = World.create(2, AUFBAU);
    const t = w.tanks[0]!;
    t.weapon = waffeNamens('Dreierpack').id;
    const vorher = w.hash();
    expect(flugvorschau(w.terrain, w.tanks, w.wind, t)).toHaveLength(3);
    expect(w.hash()).toBe(vorher);
  });
});

import { describe, expect, it } from 'vitest';
import {
  MAPS,
  mapAusCode,
  mapCode,
  mapVon,
  sichereStartspalten,
  zufallsMap,
} from '../src/sim/maps';
import { MAP_FORMEN } from '../src/sim/mapform';
import { aufstellung, startColumns } from '../src/sim/setup';
import { TANK_HALF_W } from '../src/sim/tank';
import { ROCK_H, STANDARD_MAP, Terrain, WORLD_H, WORLD_W } from '../src/sim/terrain';
import { Match } from '../src/sim/turn';
import { World } from '../src/sim/world';

describe('Maps (2.15)', () => {
  it('8 bis 10 Maps mit eigenen Namen und gültigen Parametern', () => {
    expect(MAPS.length).toBeGreaterThanOrEqual(8);
    expect(MAPS.length).toBeLessThanOrEqual(10);
    expect(new Set(MAPS.map((d) => d.id)).size).toBe(MAPS.length);
    for (const d of MAPS) {
      expect(MAP_FORMEN).toContain(d.params.form);
      expect(mapAusCode(mapCode({ params: d.params, seed: 1 }))).not.toBeNull();
    }
  });

  it('der Standard-Generator ist unverändert: STANDARD_MAP gleich ohne Angabe', () => {
    for (const seed of [1, 42, 31337]) {
      expect(Terrain.generate(seed, WORLD_W, WORLD_H, STANDARD_MAP).mask).toEqual(
        Terrain.generate(seed).mask,
      );
    }
  });

  for (const d of MAPS) {
    it(`${d.id}: erzeugbar, deterministisch, Fels unten, Oberfläche im Bild`, () => {
      for (const seed of [1, 7, 12345, 999999]) {
        const a = Terrain.generate(seed, WORLD_W, WORLD_H, d.params);
        const b = Terrain.generate(seed, WORLD_W, WORLD_H, d.params);
        expect(a.mask).toEqual(b.mask);
        for (let x = 0; x < WORLD_W; x += 10) {
          const s = a.surfaceY(x);
          expect(s).toBeGreaterThanOrEqual(Math.floor(WORLD_H * 0.35));
          expect(s).toBeLessThanOrEqual(WORLD_H - ROCK_H - 100);
        }
      }
    });
  }

  it('die Maps sehen verschieden aus', () => {
    const profile = MAPS.map((d) =>
      Array.from({ length: 16 }, (_, i) =>
        Terrain.generate(5, WORLD_W, WORLD_H, d.params).surfaceY(50 + i * 100),
      ).join(','),
    );
    expect(new Set(profile).size).toBe(MAPS.length);
  });

  it('Map-Code hin und zurück', () => {
    for (const d of MAPS) {
      for (const seed of [1, 987, 999999]) {
        const code = mapCode({ params: d.params, seed });
        expect(code).toMatch(/^[A-Z]{3}(-\d+){5}$/);
        expect(mapAusCode(code)).toEqual({ params: d.params, seed });
        expect(mapAusCode(` ${code.toLowerCase()} `)).toEqual({ params: d.params, seed });
        expect(mapVon(mapAusCode(code)!.params)?.id).toBe(d.id);
      }
    }
    const z = zufallsMap(4711);
    expect(mapAusCode(mapCode(z))).toEqual(z);
    expect(mapVon(z.params)).toBeUndefined();
  });

  it('kaputte Map-Codes werden abgelehnt', () => {
    for (const s of [
      '',
      'SCH',
      'XXX-50-60-100-35-1',
      'SCH-50-60-100-35',
      'SCH-50-60-100-35-0',
      'SCH-50-60-100-35-1000000',
      'SCH-90-60-100-35-5',
      'SCH-50-60-100-99-5',
      'SCH-5a-60-100-35-5',
      'SCH-50-60-100-35-5-7',
      'SCH--50-60-100-35-5',
    ]) {
      expect(mapAusCode(s), s).toBeNull();
    }
  });

  it('gleicher Code, gleiche Welt: Gelände und Startplätze', () => {
    const w = mapAusCode('SCH-50-60-100-35-48213')!;
    const s = aufstellung([0, 1, 2], 'gemischt', w.seed);
    const a = World.create(w.seed, s, w.params);
    const b = World.create(w.seed, s, w.params);
    expect(a.hash()).toBe(b.hash());
    expect(a.tanks.map((t) => t.x)).toEqual(b.tanks.map((t) => t.x));
  });

  it('Startplätze gültig: sicher, eben, mit Abstand, Reihenfolge bleibt', () => {
    const defs = [...MAPS.map((d) => d.params), STANDARD_MAP];
    for (const params of defs) {
      for (const seed of [1, 2, 3, 4, 5, 6]) {
        for (const n of [2, 3, 5, 8]) {
          const wunsch = startColumns(n);
          const t = Terrain.generate(seed, WORLD_W, WORLD_H, params);
          const roh = t.clone();
          const cols = sichereStartspalten(t, wunsch);
          const name = `${params.form} ${params.hoehe} Seed ${seed} n=${n}`;
          for (let i = 0; i < n; i++) {
            const c = cols[i]!;
            expect(Math.abs(c - wunsch[i]!), name).toBeLessThanOrEqual(240);
            expect(c, name).toBeGreaterThan(TANK_HALF_W);
            expect(c, name).toBeLessThan(WORLD_W - TANK_HALF_W);
            const h = t.surfaceY(c);
            // eben unter dem Panzer
            for (let d = -TANK_HALF_W; d <= TANK_HALF_W; d++)
              expect(t.surfaceY(c + d), name).toBe(h);
            // nicht im Abgrund: das ursprüngliche Umland ist höchstens 80 Pixel höher
            expect(h - roh.surfaceY(c - 120), name).toBeLessThanOrEqual(80);
            expect(h - roh.surfaceY(c + 120), name).toBeLessThanOrEqual(80);
            if (i > 0) expect(c - cols[i - 1]!, name).toBeGreaterThanOrEqual(40);
          }
        }
      }
    }
  });

  it('Match mit Map: alle Panzer stehen auf dem Boden und fallen nicht', () => {
    for (const d of MAPS) {
      const s = aufstellung([0, 1, 2, 3, 4], 'gemischt', 9);
      const m = Match.create(9, s, { map: d.params });
      for (let i = 0; i < 30; i++) m.world.step([]);
      for (const t of m.world.tanks) {
        expect(t.vy, d.id).toBe(0);
        expect(t.hp, d.id).toBe(200);
      }
    }
  });
});

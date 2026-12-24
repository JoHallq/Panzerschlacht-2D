import { describe, expect, it } from 'vitest';
import { MISSIONEN } from '../src/karriere/missionen';
import { BIOME, biomVon, brockenFarben, rgb } from '../src/render/biom';
import { lichtAbfall, lichtpunkte, nebelRauschen } from '../src/render/licht';
import { Match } from '../src/sim/turn';

describe('Biome', () => {
  it('Standard ist blau; Mond und Nacht gehen vor, sonst zählt das Gebiet der Mission', () => {
    const von = (id: string) =>
      biomVon(
        'normal',
        MISSIONEN.find((m) => m.id === id)!,
      );
    expect(biomVon('normal')).toBe('normal');
    expect([von('wueste-1'), von('eis-2'), von('vulkan-6')]).toEqual(['wueste', 'eis', 'vulkan']);
    expect(biomVon('mond', MISSIONEN[0]!)).toBe('mond');
    expect(biomVon('nacht')).toBe('nacht');
  });

  it('Brocken haben die Farbe des Bodens', () => {
    expect(rgb('#102030', 0.5)).toEqual([8, 16, 24]);
    expect(brockenFarben('eis')[0]).toBe(`rgb(${rgb(BIOME.eis.boden).join(',')})`);
  });
});

describe('Licht und Nebel', () => {
  it('leuchtet um fliegende Schüsse und klingt bei Explosionen ab', () => {
    const m = Match.create(3, [
      { team: 0, col: 200 },
      { team: 1, col: 1400 },
    ]);
    const w = m.world;
    expect(lichtpunkte(w)).toEqual([]);
    w.explosions.push({ x: 500, y: 400, r: 20, tick: w.tick });
    const frisch = lichtpunkte(w)[0]!;
    expect(frisch).toMatchObject({ x: 500, y: 400, staerke: 1 });
    w.tick += 5;
    expect(lichtpunkte(w)[0]!.staerke).toBeLessThan(1);
    w.tick += 1000;
    expect(lichtpunkte(w)).toEqual([]);
  });

  it('Licht fällt schnell ab und läuft am Rand ohne Kante aus', () => {
    expect(lichtAbfall(0)).toBe(1);
    expect(lichtAbfall(0.3)).toBeLessThan(0.25);
    expect(lichtAbfall(0.95)).toBeLessThan(0.002);
    expect(lichtAbfall(1)).toBe(0);
  });

  it('das Rauschen bleibt zwischen 0 und 1 und kachelt waagerecht ohne Naht', () => {
    let a = 7;
    const zufall = (): number => (a = (a * 16807) % 2147483647) / 2147483647;
    const [b, h] = [200, 100];
    const r = nebelRauschen(b, h, zufall);
    let sprung = 0;
    for (let y = 0; y < h; y++) sprung = Math.max(sprung, Math.abs(r[y * b]! - r[y * b + b - 1]!));
    expect(Math.min(...r)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...r)).toBeLessThanOrEqual(1);
    expect(sprung).toBeLessThan(0.12);
  });
});

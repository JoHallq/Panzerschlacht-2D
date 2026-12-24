import { afterEach, describe, expect, it } from 'vitest';
import { GEBIETE, MISSIONEN } from '../src/karriere/missionen';
import { setzeProfil } from '../src/profil/aktuell';
import { eigenerPool } from '../src/profil/forschung';
import { neuesProfil } from '../src/profil/profil';
import { WEAPONS } from '../src/sim/weapons';
import { App } from '../src/ui/app';
import { missionsMatch } from '../src/ui/matchBau';

afterEach(() => setzeProfil(neuesProfil()));

describe('Matches aus dem Profil', () => {
  it('Spielen vom Startbildschirm: gleiche Map, aber mit den gerade verteilten Punkten', () => {
    const p = neuesProfil();
    setzeProfil(p);
    const app = new App();
    const { seed, terrain } = app.match.world;
    expect(app.match.world.tanks[0]!.critChance).toBe(2);
    // Punkte erst nach dem Bau der Map im Hintergrund verteilt
    p.techtree = { chassis: 0, ketten: 0, waffe: 25 };
    p.ausgeschlossen = [0];
    app.starten();
    expect(app.match.world.seed).toBe(seed);
    expect(app.match.world.terrain.mask).toEqual(terrain.mask);
    expect(app.match.world.tanks[0]!.critChance).toBe(20);
    expect(app.match.world.tanks[0]!.pool).not.toContain(0);
    expect(app.match.world.tanks[1]!.critChance).toBe(2);
  });

  it('Missionen ziehen aus dem eigenen Pool, Gegner bis zur Stufe des Gebiets, Verbündete aus allen', () => {
    const p = neuesProfil();
    setzeProfil(p);
    const m = missionsMatch(MISSIONEN[0]!);
    const pool = eigenerPool(p);
    expect([...m.world.tanks[0]!.pool!].sort((a, b) => a - b)).toEqual(
      [...pool].sort((a, b) => a - b),
    );
    for (const id of m.world.tanks[0]!.waffen) expect(pool).toContain(id);
    for (const id of ['wueste-1', 'wueste-5', 'eis-1', 'vulkan-3', 'vulkan-6']) {
      const mission = MISSIONEN.find((x) => x.id === id)!;
      const max = GEBIETE[mission.gebiet]!.gegnerStufe;
      const match = missionsMatch(mission);
      const voll = match.world.tanks[0]!.maxHp;
      mission.einstellungen.bots.forEach((b, i) => {
        const t = match.world.tanks[i + 1]!;
        if (!mission.boss) {
          const prozent = b.team === 0 ? 100 : (mission.gegnerLeben ?? 100);
          expect(t.maxHp, id).toBe((voll * prozent) / 100);
        }
        if (b.team === 0) {
          expect(t.pool, id).toBeUndefined();
          return;
        }
        expect(Math.max(...t.pool!.map((w) => WEAPONS[w]!.stufe)), id).toBe(max);
        for (const w of t.waffen) expect(WEAPONS[w]!.stufe, id).toBeLessThanOrEqual(max);
      });
    }
  });
});

import { describe, expect, it } from 'vitest';
import {
  bereinigen,
  matchAus,
  problem,
  standardEinstellungen,
  teamsDerPanzer,
  type Einstellungen,
} from '../src/ui/einstellungen';

function mit(aenderung: Partial<Einstellungen>): Einstellungen {
  return bereinigen({ ...standardEinstellungen(), ...aenderung });
}

describe('Einstellungen des Game Creators (2.3)', () => {
  it('Alle gegen alle: jeder Panzer ein eigenes Team; Teams: wie eingestellt', () => {
    const bots = [
      { team: 0, stufe: 'leicht' as const },
      { team: 2, stufe: 'schwer' as const },
    ];
    expect(teamsDerPanzer(mit({ modus: 'ffa', bots }))).toEqual([0, 1, 2]);
    expect(teamsDerPanzer(mit({ modus: 'teams', bots }))).toEqual([0, 0, 2]);
    expect(problem(mit({ modus: 'teams', bots: [{ team: 0, stufe: 'leicht' }] }))).toBe(
      'keinGegner',
    );
    expect(problem(mit({ modus: 'ffa', bots: [{ team: 0, stufe: 'leicht' }] }))).toBeNull();
  });

  it('kaputte oder fremde Werte landen in den Grenzen', () => {
    const e = bereinigen({
      zugzeit: 99,
      runden: -4,
      leben: 9,
      windMax: 0,
      bots: Array.from({ length: 12 }, () => ({ team: 7, stufe: 'mittel' as const })),
    });
    expect(e.zugzeit).toBe(40);
    expect(e.runden).toBe(3);
    expect(e.leben).toBe(4);
    expect(e.windMax).toBe(1);
    expect(e.bots.length).toBe(7);
    expect(e.bots.every((b) => b.team <= 3)).toBe(true);
  });

  it('das Match übernimmt Leben, Zugzeit, Wind und Zugsystem', () => {
    const m = matchAus(mit({ leben: 3, zugzeit: 20, wind: false, zugsystem: 'einzeln' }), 77);
    expect(m.world.tanks.length).toBe(4);
    expect(m.world.tanks.every((t) => t.maxHp === 600 && t.hp === 600)).toBe(true);
    expect(m.turnTicks).toBe(20 * 60);
    expect(m.world.wind).toBe(0);
    expect(m.turnMode).toBe('einzeln');
  });

  it('Rundenlimit: nach der letzten Runde gewinnt, wer mehr Leben übrig hat', () => {
    for (const zugsystem of ['einzeln', 'gleichzeitig'] as const) {
      const m = matchAus(
        mit({ modus: 'teams', zugsystem, zugzeit: 20, rundenLimit: true, runden: 3 }),
        5,
      );
      // Team 1 angeschlagen: es gewinnt dein Team, ohne dass jemand schießt
      for (const t of m.world.tanks) if (t.team === 1) t.hp = 50;
      for (let i = 0; i < 100000 && m.phase !== 'over'; i++) m.step([]);
      expect(m.phase).toBe('over');
      expect(m.round).toBe(3);
      expect(m.winner).toBe(0);
    }
  });

  it('ohne Rundenlimit läuft das Match weiter', () => {
    const m = matchAus(mit({ zugzeit: 20, rundenLimit: false }), 5);
    for (let i = 0; i < 30000; i++) m.step([]);
    expect(m.phase).not.toBe('over');
    expect(m.round).toBeGreaterThan(3);
  });
});

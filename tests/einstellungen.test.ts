import { describe, expect, it } from 'vitest';
import { MAPS, mapCode } from '../src/sim/maps';
import {
  bereinigen,
  codeAus,
  mapWahl,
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

describe('Spielarten und Maps im Game Creator (2.12, 2.15)', () => {
  it('Punkte-Modus: Match mit Rundenlimit, Leben sinken nicht', () => {
    const m = matchAus(mit({ spielart: 'punkte', rundenLimit: false, runden: 4 }), 5);
    expect(m.modus).toBe('punkte');
    expect(m.roundLimit).toBe(4);
    m.world.hurt(m.world.tanks[2]!, 80, { shooter: 0 });
    expect(m.world.tanks[2]!.hp).toBe(200);
    expect(m.world.modus.punkte[0]).toBe(80);
  });

  it('Juggernaut: jeder für sich, einzeln nacheinander, ein Juggernaut mit mehr Leben', () => {
    const e = mit({ spielart: 'juggernaut', modus: 'teams', zugsystem: 'gleichzeitig', leben: 2 });
    expect(teamsDerPanzer(e)).toEqual([0, 1, 2, 3]);
    expect(problem(e)).toBeNull();
    const m = matchAus(e, 9);
    expect(m.modus).toBe('juggernaut');
    expect(m.turnMode).toBe('einzeln');
    expect(m.ffa).toBe(true);
    const jug = m.world.modus.juggernaut;
    expect(m.world.tanks.map((t) => t.hp)).toEqual(
      m.world.tanks.map((t) => (t.id === jug ? 900 : 400)),
    );
  });

  it('alte Einstellungen mit mapZufall werden übernommen', () => {
    expect(bereinigen({ mapZufall: true } as never).mapArt).toBe('zufall');
    const alt = bereinigen({ mapZufall: false, seed: 77 } as never);
    expect(alt.mapArt).toBe('seed');
    expect(alt.seed).toBe(77);
    expect(bereinigen({ mapArt: 'quatsch' as never }).mapArt).toBe('zufall');
    expect(bereinigen({ mapIndex: 99 }).mapIndex).toBe(MAPS.length - 1);
    expect(bereinigen({ spielart: 'x' as never }).spielart).toBe('normal');
    expect(bereinigen({ mapCode: 'sch-5 0!' }).mapCode).toBe('SCH-50');
  });

  it('jede Map-Art ergibt eine passende Map', () => {
    const e = mit({ seed: 42, mapIndex: 4 });
    expect(mapWahl({ ...e, mapArt: 'zufall' }, 100)).toMatchObject({ seed: 100 });
    expect(mapWahl({ ...e, mapArt: 'seed' }, 100).seed).toBe(42);
    const karte = mapWahl({ ...e, mapArt: 'karte' }, 100);
    expect(karte).toEqual({ params: MAPS[4]!.params, seed: 42 });
    const zufallMap = mapWahl({ ...e, mapArt: 'zufallMap' }, 100);
    expect(MAPS.map((d) => d.params)).toContainEqual(zufallMap.params);
    const code = mapCode({ params: MAPS[2]!.params, seed: 555 });
    expect(mapWahl({ ...e, mapArt: 'code', mapCode: code }, 100)).toEqual({
      params: MAPS[2]!.params,
      seed: 555,
    });
    expect(codeAus({ ...e, mapArt: 'karte' }, 1)).toBe(mapCode(karte));
  });

  it('ungültiger Map-Code verhindert den Start', () => {
    expect(problem(mit({ mapArt: 'code', mapCode: 'QUATSCH' }))).toBe('codeUngueltig');
    expect(problem(mit({ mapArt: 'code', mapCode: 'SCH-50-60-100-35-9' }))).toBeNull();
  });

  it('gleiche Map-Wahl ergibt dasselbe Match; der Code reproduziert die Map', () => {
    const e = mit({ mapArt: 'karte', mapIndex: 5, seed: 321 });
    const a = matchAus(e, 1);
    const b = matchAus(e, 999);
    expect(a.hash()).toBe(b.hash());
    const c = matchAus({ ...e, mapArt: 'code', mapCode: codeAus(e, 1) }, 5);
    expect(c.hash()).toBe(a.hash());
  });
});

describe('Waffen-Pool und Start-Items im Game Creator (2.8, 2.11)', () => {
  it('Standard: Eigener Pool und je ein Item; Fremdes wird bereinigt', () => {
    const s = standardEinstellungen();
    expect(s.waffen).toBe('eigen');
    expect(s.items).toBe(true);
    const b = bereinigen({ waffen: 'quatsch' as never, items: 3 as never });
    expect(b.waffen).toBe('eigen');
    expect(b.items).toBe(true);
    expect(bereinigen({ waffen: 'alle', items: false })).toMatchObject({
      waffen: 'alle',
      items: false,
    });
  });

  it('das Match zieht nach der Einstellung', () => {
    const eigen = matchAus(mit({ waffen: 'eigen', items: true }), 5);
    expect(eigen.world.tanks.every((t) => !t.unbegrenzt && t.waffen.length === 12)).toBe(true);
    expect(eigen.world.tanks.every((t) => t.items.every((n) => n === 1))).toBe(true);
    const alle = matchAus(mit({ waffen: 'alle', items: false }), 5);
    expect(alle.world.tanks.every((t) => t.unbegrenzt)).toBe(true);
    expect(alle.world.tanks.every((t) => t.items.every((n) => n === 0))).toBe(true);
  });
});

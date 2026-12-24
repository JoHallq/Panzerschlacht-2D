import { describe, expect, it } from 'vitest';
import { BossAnzeige, HEILUNG_SAMMELN, SPRUNG_DAUER } from '../src/app/bossAnzeige';
import { BotPlayer } from '../src/bot/bot';
import { GEBIETE, MISSIONEN, missionenImGebiet, missionVon } from '../src/karriere/missionen';
import { matchDerMission } from '../src/karriere/missionsMatch';
import { gebietOffen, muenzenFuer, naechsteMission } from '../src/karriere/sterne';
import { eigenerPool } from '../src/profil/forschung';
import { neuesProfil } from '../src/profil/profil';
import { BOSS_SPRUNG_ALLE_ZUEGE } from '../src/sim/boss';
import { SPRUNG_ANSPRUECHE, bossSpringt, sprungZiele } from '../src/sim/bossSprung';
import type { BossArt, BossEreignis, BossInfo } from '../src/sim/bossTypen';
import { loadMatch, saveMatch } from '../src/sim/save';
import { createTank, tankCol, tankFoot } from '../src/sim/tank';
import type { Terrain } from '../src/sim/terrain';
import { Match } from '../src/sim/turn';
import { Rng } from '../src/sim/rng';
import { World, type Input } from '../src/sim/world';
import { punktKnoepfe, punktPos } from '../src/render/karriere';
import { KarriereScreen, SCHIEBE_MS } from '../src/ui/karriere';
import { eben } from './paket4-hilfe';

/** Welt mit Spieler links und Boss rechts auf ebenem Boden. */
function welt(art: BossArt, terrain: Terrain = eben()): World {
  const boss = { art, leben: 300, schild: 0 };
  const w = new World(
    1,
    terrain,
    [
      createTank(0, 0, 300, terrain),
      createTank(1, 1, 700, terrain, undefined, undefined, undefined, boss),
    ],
    new Rng(3),
  );
  for (const t of w.tanks) t.armor = 0;
  return w;
}

function match(art: BossArt, seed = 5): Match {
  const boss = { art, leben: 300, schild: 0 };
  return Match.create(
    seed,
    [
      { team: 0, col: 300 },
      { team: 1, col: 1100, boss },
    ],
    { windMax: 0 },
  );
}

/** Lässt Züge ohne Schuss verstreichen, bis Panzer id einen neuen Zug beginnt. */
function bisZug(m: Match, id: number): void {
  const turn = m.turn;
  for (let i = 0; i < 200000 && !(m.phase === 'plan' && m.current === id && m.turn !== turn); i++) {
    m.step();
  }
  expect(m.phase === 'plan' && m.current === id).toBe(true);
}

describe('Mond und Nacht: Gebiete', () => {
  it('Umgebung, Wind, Münzen und Stufe passen zum Gebiet', () => {
    for (const [g, id, faktor] of [
      [3, 'mond', 25],
      [4, 'nacht', 30],
    ] as const) {
      expect(GEBIETE[g]).toMatchObject({ id, muenzenFaktor10: faktor, umgebung: id });
      expect(GEBIETE[g]!.gegnerStufe).toBe(GEBIETE[2]!.gegnerStufe);
      const liste = missionenImGebiet(g);
      expect(liste).toHaveLength(6);
      for (const m of liste) {
        expect(m.einstellungen.umgebung, m.id).toBe(id);
        expect(m.einstellungen.wind, m.id).toBe(id !== 'mond');
      }
      expect(liste.some((m) => m.einstellungen.lavaAb > 0)).toBe(true);
    }
  });

  it('jede Mission startet mit ihrer Umgebung; auf dem Mond weht kein Wind', () => {
    for (const m of MISSIONEN.filter((q) => q.gebiet >= 3)) {
      const p = neuesProfil();
      const spiel = matchDerMission(m, p.techtree, eigenerPool(p));
      expect(spiel.world.umgebung, m.id).toBe(m.einstellungen.umgebung);
      if (m.gebiet === 3) expect(spiel.world.wind).toBe(0);
    }
  });

  it('öffnet sich wie bisher mit 8 Sternen; alte Profile behalten ihren Stand', () => {
    const p = neuesProfil();
    for (const m of MISSIONEN) if (m.gebiet < 3) p.karriere[m.id] = 3;
    expect(gebietOffen(p, 3)).toBe(true);
    expect(gebietOffen(p, 4)).toBe(false);
    expect(naechsteMission(p).id).toBe('mond-1');
    expect(muenzenFuer(missionVon('nacht-1')!, 0, 1)).toBe(60);
  });
});

describe('Boss: Kraterkönig', () => {
  it('springt genau nach jedem zweiten eigenen Zug, weit genug und sicher', () => {
    expect(BOSS_SPRUNG_ALLE_ZUEGE).toBe(2);
    const m = match('krater');
    const boss = m.world.tanks[1]!;
    const spruenge: BossInfo[] = [];
    m.world.observer = { boss: (_i, e, _z, info) => e === 'sprung' && spruenge.push(info!) };
    for (let zug = 1; zug <= 6; zug++) {
      bisZug(m, 1);
      const vorher = tankCol(boss);
      bisZug(m, 0);
      // hat der Boss angefangen, zählt sein erster Zug schon mit
      const springt = boss.boss!.zuege! % 2 === 0;
      expect(tankCol(boss) !== vorher, `Zug ${zug}`).toBe(springt);
      if (springt) {
        expect(Math.abs(tankCol(boss) - vorher)).toBeGreaterThanOrEqual(SPRUNG_ANSPRUECHE[0]!.weg);
        expect(Math.abs(tankCol(boss) - tankCol(m.world.tanks[0]!))).toBeGreaterThanOrEqual(150);
        expect(m.world.terrain.isSolid(tankCol(boss), tankFoot(boss))).toBe(true);
      }
    }
    expect(spruenge.length).toBeGreaterThanOrEqual(3);
    expect(spruenge).toHaveLength(Math.floor(boss.boss!.zuege! / 2));
    expect(spruenge[0]!.nach!.x).not.toBe(spruenge[0]!.von!.x);
  });

  it('andere Bosse springen nicht und haben keinen Zähler', () => {
    expect('zuege' in welt('koloss').tanks[1]!.boss!).toBe(false);
    expect(welt('krater').tanks[1]!.boss!.zuege).toBe(0);
  });

  it('nie in die Lava, auch nicht in die des nächsten Anstiegs', () => {
    const w = welt('krater');
    const t = w.terrain;
    // Boden links vom Boss tiefer: dort steht schon die Lava
    for (let x = 0; x < 500; x++) {
      for (let y = 0; y < t.height - 30; y++) t.mask[y * t.width + x] = 0;
    }
    w.lava = { ab: 3, hoehe: 40, gebrannt: 0 };
    for (let i = 0; i < 30; i++) {
      bossSpringt(w, w.tanks[1]!);
      expect(tankCol(w.tanks[1]!)).toBeGreaterThanOrEqual(500);
      expect(tankFoot(w.tanks[1]!)).toBeLessThanOrEqual(t.height - 80);
    }
  });

  it('nach viel Zerstörung: nimmt die verbliebene Säule, ohne Boden bleibt er stehen', () => {
    const w = welt('krater');
    const t = w.terrain;
    const boss = w.tanks[1]!;
    const hoehe = t.surfaceY(1200);
    // nur noch eine schmale Säule bei 1200
    for (let x = 0; x < t.width; x++) {
      if (x >= 1198 && x <= 1202) continue;
      for (let y = 0; y < t.height; y++) t.mask[y * t.width + x] = 0;
    }
    expect(sprungZiele(w, boss, SPRUNG_ANSPRUECHE[0]!)).toEqual([]);
    expect(bossSpringt(w, boss)).toBe(true);
    expect(Math.abs(tankCol(boss) - 1200)).toBeLessThanOrEqual(2);
    expect(tankFoot(boss)).toBe(hoehe);
    t.mask.fill(0);
    const x = boss.x;
    expect(bossSpringt(w, boss)).toBe(false);
    expect(boss.x).toBe(x);
  });
});

describe('Boss: Nachtmahr', () => {
  it('heilt die Hälfte des Schadens am Gegner, höchstens bis zu den vollen Leben', () => {
    const w = welt('nacht');
    const b = w.tanks[1]!;
    const ev: [BossEreignis, number | undefined][] = [];
    w.observer = { boss: (_i, e, _z, info) => ev.push([e, info?.menge]) };
    w.hurt(w.tanks[0]!, 40, { shooter: 1 });
    expect(ev).toEqual([]); // voll: nichts zu heilen
    b.hp = 250;
    w.hurt(w.tanks[0]!, 40, { shooter: 1 });
    expect(b.hp).toBe(270);
    b.hp = 295;
    w.hurt(w.tanks[0]!, 40, { shooter: 1 });
    expect(b.hp).toBe(300);
    expect(ev).toEqual([
      ['heilung', 20],
      ['heilung', 5],
    ]);
  });

  it('Selbstschaden, Treffer des Gegners und ein Item Schild heilen nicht', () => {
    const w = welt('nacht');
    const b = w.tanks[1]!;
    b.hp = 200;
    w.hurt(b, 20, { shooter: 1 });
    expect(b.hp).toBe(180); // Selbstschaden trifft, heilt aber nicht
    w.hurt(w.tanks[0]!, 20, { shooter: 0 });
    w.tanks[0]!.schild = true;
    w.hurt(w.tanks[0]!, 20, { shooter: 1 });
    expect(b.hp).toBe(180);
  });

  it('andere Bosse heilen nicht', () => {
    const w = welt('lava');
    w.tanks[1]!.hp = 200;
    w.hurt(w.tanks[0]!, 40, { shooter: 1 });
    expect(w.tanks[1]!.hp).toBe(200);
  });
});

describe('Boss Mond und Nacht: Bots, Determinismus, Speicherstand', { timeout: 120000 }, () => {
  it.each(['mond-6', 'nacht-6'])(
    '%s läuft mit Bots, zeigt seine Regel und ist reproduzierbar',
    (id) => {
      const lauf = (): { hashes: number[]; spiel: Match; ev: BossEreignis[] } => {
        const m = missionVon(id)!;
        const p = neuesProfil();
        const spiel = matchDerMission(m, p.techtree, eigenerPool(p));
        const ev: BossEreignis[] = [];
        spiel.world.observer = { boss: (_i, e) => ev.push(e) };
        const bots = [new BotPlayer(0, 'schwer'), new BotPlayer(1, 'mittel')];
        const hashes: number[] = [];
        // bis die Regel zu sehen war und noch gut einen Zug weiter; der ganze Kampf dauert in der CI zu lange
        let ende = 40000;
        for (let i = 0; i < ende && spiel.phase !== 'over'; i++) {
          spiel.step(bots.map((b) => b.input(spiel)).filter((x): x is Input => x !== null));
          if (i % 300 === 0) hashes.push(spiel.hash());
          if (ende === 40000 && ev.includes(id === 'mond-6' ? 'sprung' : 'heilung'))
            ende = i + 1500;
        }
        hashes.push(spiel.hash());
        return { hashes, spiel, ev };
      };
      const a = lauf();
      expect(a.ev).toContain(id === 'mond-6' ? 'sprung' : 'heilung');
      expect(lauf().hashes).toEqual(a.hashes);
    },
  );

  it.each(['krater', 'nacht'] as const)('Speichern und Laden mitten im Kampf (%s)', (art) => {
    const m = match(art, 11);
    bisZug(m, 1);
    bisZug(m, 0);
    bisZug(m, 1);
    const m2 = loadMatch(JSON.parse(JSON.stringify(saveMatch(m))));
    expect(m2.hash()).toBe(m.hash());
    expect(m2.world.tanks[1]!.boss).toEqual(m.world.tanks[1]!.boss);
    // beide rechnen gleich weiter, auch über den nächsten Sprung
    for (let i = 0; i < 6000; i++) {
      m.step();
      m2.step();
    }
    expect(m2.hash()).toBe(m.hash());
  });
});

describe('Boss-Anzeige: Sprung und Heilung', () => {
  it('der Sprung hinterlässt eine Spur, die verschwindet', () => {
    const a = new BossAnzeige();
    a.ereignis(1, 'sprung', 10, { von: { x: 1, y: 2 }, nach: { x: 3, y: 4 } });
    expect(a.spruenge(10)).toHaveLength(1);
    expect(a.sichtbar(10)[0]!.art).toBe('sprung');
    expect(a.spruenge(10 + SPRUNG_DAUER)).toEqual([]);
  });

  it('kurz aufeinander folgende Heilungen werden zusammengezählt', () => {
    const a = new BossAnzeige();
    a.ereignis(1, 'heilung', 10, { menge: 5 });
    a.ereignis(1, 'heilung', 20, { menge: 7 });
    expect(a.sichtbar(20)).toEqual([{ art: 'heilung', start: 20, menge: 12 }]);
    expect(a.heilung(20)).toBe(12);
    a.ereignis(1, 'heilung', 20 + HEILUNG_SAMMELN, { menge: 3 });
    expect(a.sichtbar(20 + HEILUNG_SAMMELN)).toHaveLength(2);
  });
});

describe('Weltkarte mit 5 Gebieten', () => {
  const profilAlles = (): ReturnType<typeof neuesProfil> => {
    const p = neuesProfil();
    for (const m of MISSIONEN) p.karriere[m.id] = 3;
    return p;
  };
  const schirm = (id: string): { s: KarriereScreen; zeit: { t: number } } => {
    const p = profilAlles();
    const zeit = { t: 1000 };
    const s = new KarriereScreen(
      () => p,
      missionVon(id),
      () => zeit.t,
    );
    return { s, zeit };
  };
  const gebiete = (s: KarriereScreen): number[] => [
    ...new Set(
      s
        .knoepfe()
        .filter((k) => k.id.startsWith('m:'))
        .map((k) => missionVon(k.id.slice(2))!.gebiet),
    ),
  ];

  it('öffnet beim Gebiet der Auswahl und zeigt drei Gebiete', () => {
    expect(schirm('wueste-1').s.ansicht).toBe(0);
    expect(schirm('vulkan-2').s.ansicht).toBe(1);
    expect(schirm('nacht-3').s.ansicht).toBe(2);
    expect(gebiete(schirm('vulkan-1').s)).toEqual([1, 2, 3]);
  });

  it('Pfeile verschieben um ein Gebiet und bleiben in den Grenzen', () => {
    const { s, zeit } = schirm('wueste-1');
    const ids = (): string[] => s.knoepfe().map((k) => k.id);
    expect(ids()).toContain('rechts');
    expect(ids()).not.toContain('links');
    s.klick('rechts');
    expect(s.ansicht).toBe(1);
    expect(s.versatz()).toBe(0); // gleitet erst
    zeit.t += SCHIEBE_MS / 2;
    expect(s.versatz()).toBeGreaterThan(0);
    expect(s.versatz()).toBeLessThan(1);
    zeit.t += SCHIEBE_MS;
    expect(s.versatz()).toBe(1);
    s.schiebe(1);
    s.schiebe(1);
    expect(s.ansicht).toBe(2);
    expect(ids()).not.toContain('rechts');
    expect(gebiete(s)).toEqual([2, 3, 4]);
    // verschieben ändert die Auswahl nicht
    expect(s.auswahl.id).toBe('wueste-1');
  });

  it('die Karte folgt der Auswahl mit den Pfeiltasten', () => {
    const { s } = schirm('wueste-1');
    for (let i = 0; i < 3 * 6; i++) s.taste('ArrowRight');
    expect(s.auswahl.id).toBe('mond-1');
    expect(s.ansicht).toBe(1);
    for (let i = 0; i < 40; i++) s.taste('ArrowLeft');
    expect(s.ansicht).toBe(0);
  });

  it('die Punkte liegen in allen Stellungen auf denselben drei Plätzen', () => {
    for (let ansicht = 0; ansicht <= 2; ansicht++) {
      expect(punktPos(ansicht, 0, ansicht)).toEqual(punktPos(0, 0));
      const knoepfe = punktKnoepfe(() => true, ansicht);
      expect(knoepfe).toHaveLength(18);
      for (const k of knoepfe) {
        expect(k.feld.x).toBeGreaterThanOrEqual(40);
        expect(k.feld.x + k.feld.b).toBeLessThanOrEqual(1560);
      }
    }
  });
});

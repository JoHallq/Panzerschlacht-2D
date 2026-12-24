import { describe, expect, it } from 'vitest';
import {
  AUFTRITT_MS,
  BLITZ_DAUER,
  BOSS_DAUER,
  BOSS_MAX,
  BossAnzeige,
} from '../src/app/bossAnzeige';
import { beobachte } from '../src/app/schadenZahlen';
import { Statistik } from '../src/app/statistik';
import { BOSS_TEXTE } from '../src/i18n/boss';
import {
  GEBIETE,
  MISSIONEN,
  MISSIONEN_JE_GEBIET,
  MUENZEN_JE_STERN,
  STERNE_FUER_GEBIET,
  missionenImGebiet,
} from '../src/karriere/missionen';
import {
  gebietOffen,
  missionOffen,
  muenzenFuer,
  sterneImGebiet,
  verbucheMission,
} from '../src/karriere/sterne';
import { neuesProfil } from '../src/profil/profil';
import { BOSS_STILE } from '../src/render/bossFormen';
import { zeichnePanzer } from '../src/render/tank';
import type { BossArt } from '../src/sim/bossTypen';
import { createTank } from '../src/sim/tank';
import { Terrain } from '../src/sim/terrain';
import { bereinigen, matchAus } from '../src/ui/einstellungen';
import { nameVon, seiteVon } from '../src/ui/spieler';

const BOSSE = MISSIONEN.filter((m) => m.boss);

describe('Boss-Missionen: Daten', () => {
  it('je Gebiet genau ein Boss als 6. Mission, ids wueste-6 bis nacht-6', () => {
    expect(MISSIONEN_JE_GEBIET).toBe(6);
    const ids = ['wueste-6', 'eis-6', 'vulkan-6', 'mond-6', 'nacht-6'];
    expect(BOSSE.map((m) => m.id)).toEqual(ids);
    for (let g = 0; g < GEBIETE.length; g++) {
      const liste = missionenImGebiet(g);
      expect(liste).toHaveLength(6);
      expect(liste.map((m) => m.nr)).toEqual([0, 1, 2, 3, 4, 5]);
      expect(liste[5]!.boss).toBeDefined();
      expect(liste.filter((m) => m.boss)).toHaveLength(1);
    }
    const arten = ['koloss', 'frost', 'lava', 'krater', 'nacht'];
    expect(BOSSE.map((m) => m.boss!.art)).toEqual(arten);
  });

  it('1 gegen 1, einzelne Züge, bereinigt, mit großzügigem Rundenlimit; Werte steigen', () => {
    for (const m of BOSSE) {
      const e = m.einstellungen;
      expect(bereinigen(structuredClone(e)), m.id).toEqual(e);
      expect(e.zugsystem).toBe('einzeln');
      expect(e.bots).toHaveLength(1);
      expect(e.bots[0]!.team).toBe(1);
      expect(e.mapArt).toBe('karte');
      expect(e.seed).toBeGreaterThan(0);
      expect(m.runden3).toBeGreaterThanOrEqual(3);
      expect(m.runden3).toBeLessThanOrEqual(e.runden);
      expect(e.runden).toBeGreaterThanOrEqual(25);
      expect(m.text.length).toBeGreaterThan(20);
      expect(m.name).toBe(BOSS_TEXTE.name[m.boss!.art]);
    }
    // die Leben steigen nur in den ersten drei Gebieten, danach macht die Umgebung es schwerer
    const leben = BOSSE.slice(0, 3).map((m) => m.boss!.leben);
    expect(leben).toEqual([...leben].sort((a, b) => a - b));
    expect(new Set(leben).size).toBe(3);
  });

  it('startet als Match, der Boss ist Panzer 1', () => {
    for (const m of BOSSE) {
      const match = matchAus(m.einstellungen, 1, undefined, undefined, m.boss);
      expect(match.world.tanks).toHaveLength(2);
      for (let i = 0; i < 60; i++) match.step([]);
    }
  });

  it('jede Boss-Art hat Texte und ein eigenes Aussehen', () => {
    const arten: BossArt[] = ['koloss', 'frost', 'lava', 'krater', 'nacht'];
    for (const a of arten) {
      expect(BOSS_TEXTE.name[a].length).toBeGreaterThan(3);
      expect(BOSS_TEXTE.regel[a].length).toBeGreaterThan(20);
      expect(BOSS_TEXTE.regelKurz[a].length).toBeGreaterThan(10);
      expect(BOSS_STILE[a].groesse).toBeGreaterThan(1);
      expect(BOSS_STILE[a].groesse).toBeLessThanOrEqual(1.4);
    }
    expect(new Set(arten.map((a) => BOSS_STILE[a].farbe)).size).toBe(5);
    expect(new Set(arten.map((a) => JSON.stringify(BOSS_STILE[a].rumpf))).size).toBe(5);
  });
});

describe('Boss-Missionen: Freischaltung und Münzen', () => {
  it('Boss spielbar mit 1 Stern in Mission 5, nicht früher', () => {
    const p = neuesProfil();
    const w = missionenImGebiet(0);
    for (let i = 0; i < 4; i++) p.karriere[w[i]!.id] = 1;
    expect(missionOffen(p, w[5]!)).toBe(false);
    p.karriere[w[4]!.id] = 1;
    expect(missionOffen(p, w[5]!)).toBe(true);
  });

  it('das nächste Gebiet öffnet sich weiter mit 8 Sternen, auch ohne den Boss', () => {
    const p = neuesProfil();
    const w = missionenImGebiet(0);
    [3, 3, 2].forEach((s, i) => (p.karriere[w[i]!.id] = s));
    expect(gebietOffen(p, 1)).toBe(true);
    expect(p.karriere[w[5]!.id]).toBeUndefined();
  });

  it('Sterne je Gebiet zählen bis 18, der Boss zählt mit', () => {
    const p = neuesProfil();
    for (const m of MISSIONEN) if (m.gebiet === 0) p.karriere[m.id] = 3;
    expect(sterneImGebiet(p, 0)).toBe(MISSIONEN_JE_GEBIET * 3);
    expect(MISSIONEN_JE_GEBIET * 3).toBe(18);
    expect(STERNE_FUER_GEBIET).toBe(8);
  });

  it('Münzen für Boss-Missionen sind doppelt', () => {
    const boss = BOSSE[0]!;
    const normal = missionenImGebiet(0)[4]!;
    expect(muenzenFuer(boss, 0, 3)).toBe(2 * muenzenFuer(normal, 0, 3));
    expect(muenzenFuer(boss, 0, 1)).toBe(2 * MUENZEN_JE_STERN[0]);
    const p = neuesProfil();
    const a = verbucheMission(p, boss, { gewonnen: true, lebenAnteil: 1, runden: 99 });
    expect(a.muenzen).toBe(2 * (MUENZEN_JE_STERN[0] + MUENZEN_JE_STERN[1]));
    expect(p.muenzen).toBe(a.muenzen);
  });

  it('alte Profile bleiben gültig: ohne Boss-Eintrag ist alles beim Alten', () => {
    const p = neuesProfil();
    for (const m of MISSIONEN) if (!m.boss && m.gebiet === 0) p.karriere[m.id] = 2;
    expect(sterneImGebiet(p, 0)).toBe(10);
    expect(gebietOffen(p, 1)).toBe(true);
  });
});

describe('Boss-Anzeige', () => {
  it('Schriftzüge erscheinen, laufen ab und sind auf BOSS_MAX begrenzt', () => {
    const a = new BossAnzeige();
    a.ereignis(1, 'schildWeg', 10);
    expect(a.sichtbar(10).map((e) => e.art)).toEqual(['schildWeg']);
    a.ereignis(1, 'schildDa', 20);
    a.ereignis(1, 'wut', 20);
    a.ereignis(1, 'frost', 20);
    expect(a.sichtbar(20).map((e) => e.art)).toEqual(['schildDa', 'wut', 'frost']);
    expect(a.sichtbar(20)).toHaveLength(BOSS_MAX);
    expect(a.sichtbar(20 + BOSS_DAUER)).toEqual([]);
  });

  it('Schildtreffer machen keinen Schriftzug, aber einen Blitz', () => {
    const a = new BossAnzeige();
    a.ereignis(1, 'schildTreffer', 100);
    expect(a.sichtbar(100)).toEqual([]);
    expect(a.blitz(1, 100)).toBe(1);
    expect(a.blitz(1, 100 + BLITZ_DAUER / 2)).toBeCloseTo(0.5);
    expect(a.blitz(1, 100 + BLITZ_DAUER)).toBe(0);
    expect(a.blitz(2, 100)).toBe(0);
  });

  it('Auftritt läuft etwa 3 Sekunden und nur, wenn er gestartet wurde', () => {
    const a = new BossAnzeige();
    expect(a.auftritt(500)).toBeNull();
    a.auftrittStart = 1000;
    expect(a.auftritt(1000)).toBe(0);
    expect(a.auftritt(1000 + AUFTRITT_MS / 2)).toBeCloseTo(0.5);
    expect(a.auftritt(1000 + AUFTRITT_MS)).toBeNull();
    expect(AUFTRITT_MS).toBe(3000);
  });

  it('der Beobachter der Welt leitet Boss-Ereignisse an die Anzeige', () => {
    const m = BOSSE[2]!;
    const match = matchAus(m.einstellungen, 1, undefined, undefined, m.boss);
    const zahlen = beobachte(match, new Statistik(match));
    const ziel = match.world.tanks[0]!;
    match.world.observer?.boss?.(1, 'wut');
    match.world.observer?.boss?.(1, 'frost', ziel);
    match.world.observer?.boss?.(1, 'schildTreffer');
    expect(zahlen.boss.sichtbar(match.world.tick).map((e) => e.art)).toEqual(['wut', 'frost']);
    expect(zahlen.boss.blitz(1, match.world.tick)).toBe(1);
  });
});

describe('Boss-Name und Darstellung', () => {
  const terrain = new Terrain();

  it('der Boss heißt wie der Boss statt BOT, im 1 gegen 1 und mit mehreren Panzern', () => {
    const t = createTank(1, 1, 100, terrain);
    expect(nameVon(t, 2)).toBe('BOT');
    for (const art of ['koloss', 'frost', 'lava', 'krater', 'nacht'] as const) {
      t.boss = {
        art,
        schild: 10,
        schildMax: 10,
        schildIn: 0,
        zurueck: false,
        wut: false,
        zusatzzug: false,
      };
      expect(nameVon(t, 2)).toBe(BOSS_TEXTE.name[art]);
      expect(nameVon(t, 4)).toBe(BOSS_TEXTE.name[art]);
    }
    // du selbst bleibst DU
    const ich = createTank(0, 0, 50, terrain);
    expect(nameVon(ich, 2)).toBe('DU');
  });

  it('zeichnePanzer kennt Boss und Frost und leuchtet nicht', () => {
    const befehle: string[] = [];
    const c = new Proxy(
      {},
      {
        get: (_o, k) => {
          if (k === 'shadowBlur') return 0;
          return (): void => {
            befehle.push(String(k));
          };
        },
        set: (_o, k, v) => {
          if (k === 'shadowBlur' && v) befehle.push('LEUCHTEN');
          return true;
        },
      },
    ) as unknown as CanvasRenderingContext2D;
    const basis = { x: 0, y: 0, neigung: 0, rohrWinkel: 0.5, seite: 'enemy', blick: 1 } as const;
    for (const art of ['koloss', 'frost', 'lava', 'krater', 'nacht'] as const) {
      zeichnePanzer(c, { ...basis, boss: art });
      zeichnePanzer(c, { ...basis, boss: art, frost: true });
    }
    zeichnePanzer(c, { ...basis, frost: true });
    expect(befehle).not.toContain('LEUCHTEN');
    expect(seiteVon(createTank(1, 1, 100, terrain))).toBe('enemy');
  });
});

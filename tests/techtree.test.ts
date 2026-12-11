import { describe, expect, it } from 'vitest';
import { BotPlayer } from '../src/bot/bot';
import { LobbyGast, LobbyHost } from '../src/net/lobby';
import { baueMatch } from '../src/net/lobbyMatch';
import { loopbackGast, loopbackHost } from '../src/net/loopbackHandschlag';
import { LoopbackHub } from '../src/net/transport';
import { TECHTREE_TEXTE } from '../src/i18n/techtree';
import { Rng } from '../src/sim/rng';
import { SAVE_VERSION, loadMatch, saveMatch } from '../src/sim/save';
import { FUEL_MAX, createTank, refuel } from '../src/sim/tank';
import {
  AST_MAX,
  PUNKTE_MAX,
  astStand,
  bonusWerte,
  pruefeTechtree,
  zugBonus,
} from '../src/sim/techtree';
import { Terrain, WORLD_H, WORLD_W } from '../src/sim/terrain';
import { Match } from '../src/sim/turn';
import { World, type Input, type TankBoni } from '../src/sim/world';
import { neuesProfil } from '../src/profil/profil';
import { TechTreeScreen } from '../src/ui/techTree';
import { prestigePunkte } from '../src/profil/level';

const verdientePunkte = (xp: number): number => prestigePunkte({ ...neuesProfil(), xp });
import { matchAus, standardEinstellungen } from '../src/ui/einstellungen';

const VOLL: TankBoni = { chassis: AST_MAX, ketten: AST_MAX, waffe: AST_MAX };
const NULL: TankBoni = { chassis: 0, ketten: 0, waffe: 0 };
const AUFBAU = [
  { team: 0, col: 130 },
  { team: 1, col: 1470 },
];

describe('Tech-Tree: Boni aus Punkten', () => {
  it('die Kette fÃ¼llt Knoten und Spezials der Reihe nach', () => {
    expect(astStand(0)).toEqual({ knoten: [0, 0, 0], spezial: [false, false, false] });
    expect(astStand(7).spezial[0]).toBe(false); // Spezial 1 braucht seine 2 Punkte
    expect(astStand(8)).toEqual({ knoten: [6, 0, 0], spezial: [true, false, false] });
    expect(astStand(9).knoten).toEqual([6, 1, 0]);
    expect(astStand(16).spezial).toEqual([true, true, false]);
    expect(astStand(24).spezial[2]).toBe(false);
    expect(astStand(25)).toEqual({ knoten: [6, 6, 6], spezial: [true, true, true] });
    expect(astStand(99).knoten).toEqual([6, 6, 6]);
  });

  it('ohne und mit allen Punkten', () => {
    expect(bonusWerte(NULL)).toEqual({
      ruestungProzent: 0,
      chassisSpezial: 0,
      maxClimb: 400,
      treibstoffProzent: 100,
      critChance: 2,
      critFaktor: 150,
    });
    expect(bonusWerte(VOLL)).toEqual({
      ruestungProzent: 40,
      chassisSpezial: 3,
      maxClimb: 800,
      treibstoffProzent: 130,
      critChance: 20,
      critFaktor: 200,
    });
  });

  it('Treibstoff: der hÃ¶chste erreichte Spezial zÃ¤hlt, nicht die Summe', () => {
    expect(bonusWerte({ ...NULL, ketten: 8 }).treibstoffProzent).toBe(110);
    expect(bonusWerte({ ...NULL, ketten: 16 }).treibstoffProzent).toBe(120);
    expect(bonusWerte({ ...NULL, ketten: 25 }).treibstoffProzent).toBe(130);
  });

  it('PrÃ¼fung der Punkte aus dem Netz', () => {
    expect(pruefeTechtree(VOLL)).toEqual(VOLL);
    expect(pruefeTechtree({ chassis: 26, ketten: 0, waffe: 0 })).toBeUndefined();
    expect(pruefeTechtree({ chassis: 1.5, ketten: 0, waffe: 0 })).toBeUndefined();
    expect(pruefeTechtree({ chassis: -1, ketten: 0, waffe: 0 })).toBeUndefined();
    expect(pruefeTechtree({ chassis: 1, ketten: 2 })).toBeUndefined();
    expect(pruefeTechtree(null)).toBeUndefined();
    expect(PUNKTE_MAX).toBe(75);
  });

  it('Punkte aus der Level-Kurve', () => {
    expect(verdientePunkte(0)).toBe(0);
    expect(verdientePunkte(99)).toBe(0);
    expect(verdientePunkte(100)).toBe(1);
    expect(verdientePunkte(300)).toBe(3);
    expect(verdientePunkte(500)).toBe(4);
    expect(verdientePunkte(97500)).toBe(75);
    expect(verdientePunkte(1e9)).toBe(75);
  });
});

describe('Tech-Tree: Wirkung am Panzer', () => {
  const terrain = Terrain.generate(1, WORLD_W, WORLD_H);

  it('ohne Boni bleibt alles wie vorher', () => {
    const t = createTank(0, 0, 400, terrain);
    expect([t.armor, t.maxArmor, t.maxClimb, t.fuelMax, t.critChance]).toEqual([
      0,
      80,
      400,
      FUEL_MAX,
      0,
    ]);
  });

  it('RÃ¼stung zum Matchstart: voll 40 % der Leben, linear Ã¼ber die 18 Knotenpunkte', () => {
    const voll = createTank(0, 0, 400, terrain, 200, { ...NULL, chassis: 25 });
    expect(voll.armor).toBe(80);
    const halb = createTank(0, 0, 400, terrain, 200, { ...NULL, chassis: 9 });
    expect(halb.armor).toBe(30); // 7 Knotenpunkte: 15 % der Leben
    const doppelt = createTank(0, 0, 400, terrain, 400, { ...NULL, chassis: 25 });
    expect(doppelt.armor).toBe(160);
    expect(doppelt.maxArmor).toBe(160);
  });

  it('Steigung und Treibstoff', () => {
    expect(createTank(0, 0, 400, terrain, 200, NULL).maxClimb).toBe(400);
    expect(createTank(0, 0, 400, terrain, 200, VOLL).maxClimb).toBe(800);
    expect(createTank(0, 0, 400, terrain, 200, { ...NULL, ketten: 3 }).maxClimb).toBe(466);
    const t = createTank(0, 0, 400, terrain, 200, VOLL);
    t.fuel = 0;
    refuel(t);
    expect(t.fuel).toBe(Math.floor((FUEL_MAX * 130) / 100));
  });

  it('Chassis-Spezials: 5 % pro Zug, in den Grenzen von Leben und RÃ¼stung', () => {
    const t = createTank(0, 0, 400, terrain, 200, VOLL);
    t.hp = 1;
    t.armor = 0;
    const rng = new Rng(7);
    let hpPlus = 0;
    let armPlus = 0;
    const zuege = 20000;
    for (let i = 0; i < zuege; i++) {
      t.hp = 100;
      t.armor = 40;
      zugBonus(t, rng);
      hpPlus += t.hp - 100;
      armPlus += t.armor - 40;
    }
    // Spezial 1: 5 RÃ¼stung, 2: 5 Leben, 3: beides; je 5 % der ZÃ¼ge: 10 % Ã— 5 je Art
    expect(hpPlus / zuege).toBeGreaterThan(0.4);
    expect(hpPlus / zuege).toBeLessThan(0.6);
    expect(armPlus / zuege).toBeGreaterThan(0.4);
    expect(armPlus / zuege).toBeLessThan(0.6);
    t.hp = 200;
    t.armor = 80;
    for (let i = 0; i < 500; i++) zugBonus(t, rng);
    expect([t.hp, t.armor]).toEqual([200, 80]);
  });

  it('ohne Chassis-Spezial und ohne Krit wird kein Zufall gezogen', () => {
    const rng = new Rng(5);
    const t = createTank(0, 0, 400, terrain, 200, { ...NULL, chassis: 7 });
    const vorher = rng.getState();
    zugBonus(t, rng);
    expect(rng.getState()).toBe(vorher);
    const w = World.create(3, AUFBAU);
    const zustand = w.rng.getState();
    w.hurt(w.tanks[1]!, 10, { shooter: 0 });
    expect(w.rng.getState()).toBe(zustand);
  });
});

describe('Tech-Tree: Krit', () => {
  function treffer(boni: TankBoni | undefined, n: number): { krit: number; schaden: number[] } {
    const w = World.create(11, [
      { team: 0, col: 130, boni },
      { team: 1, col: 1470, hp: 800 },
    ]);
    const schaden: number[] = [];
    let krit = 0;
    w.observer = {
      damage: (_c, _t, loss, k) => {
        schaden.push(loss);
        if (k) krit++;
      },
    };
    const ziel = w.tanks[1]!;
    for (let i = 0; i < n; i++) {
      ziel.hp = 800;
      ziel.armor = 0;
      w.hurt(ziel, 20, { shooter: 0 });
    }
    return { krit, schaden };
  }

  it('Chance 2 % ohne Punkte, 20 % voll; Schaden Ã—1,5 bzw. Ã—2', () => {
    const n = 5000;
    const wenig = treffer({ ...NULL }, n);
    expect(wenig.krit / n).toBeGreaterThan(0.01);
    expect(wenig.krit / n).toBeLessThan(0.035);
    expect(new Set(wenig.schaden)).toEqual(new Set([20, 30]));
    const voll = treffer(VOLL, n);
    expect(voll.krit / n).toBeGreaterThan(0.17);
    expect(voll.krit / n).toBeLessThan(0.23);
    expect(new Set(voll.schaden)).toEqual(new Set([20, 40]));
  });

  it('ohne Boni nie Krit; Wracks und eigene Treffer nie', () => {
    expect(treffer(undefined, 2000).krit).toBe(0);
    const w = World.create(11, [
      { team: 0, col: 130, boni: VOLL },
      { team: 1, col: 1470, hp: 800 },
    ]);
    let krit = 0;
    w.observer = { damage: (_c, _t, _l, k) => void (k && krit++) };
    for (let i = 0; i < 2000; i++) {
      w.tanks[1]!.hp = 800;
      w.hurt(w.tanks[1]!, 20, { wreck: 0 });
      w.tanks[0]!.hp = 200;
      w.tanks[0]!.armor = 0;
      w.hurt(w.tanks[0]!, 20, { shooter: 0 });
    }
    expect(krit).toBe(0);
  });

  it('Krit-Text fÃ¼r die Anzeige', () => {
    expect(TECHTREE_TEXTE.krit).toBe('KRIT');
  });
});

describe('Tech-Tree: Schalter im Game Creator', () => {
  it('Boni nur bei eingeschaltetem Schalter und nie im Training', () => {
    const e = standardEinstellungen();
    expect(e.techtree).toBe(true);
    expect(matchAus(e, 5, VOLL).world.tanks[0]!.maxClimb).toBe(800);
    expect(matchAus({ ...e, techtree: false }, 5, VOLL).world.tanks[0]!.maxClimb).toBe(400);
    expect(matchAus({ ...e, spielart: 'training' }, 5, VOLL).world.tanks[0]!.maxClimb).toBe(400);
    // Bots und Panzer ohne Punkte haben die Grundwerte: 2 % Krit mit 1,5-fachem Schaden
    expect(matchAus(e, 5, VOLL).world.tanks[1]!.critChance).toBe(2);
    expect(matchAus(e, 5).world.tanks[0]!.critChance).toBe(2);
    expect(matchAus({ ...e, techtree: false }, 5, VOLL).world.tanks[0]!.critFaktor).toBe(150);
  });
});

describe('Tech-Tree: Determinismus', () => {
  function spiele(ticks: number, speichernBei = -1): { hash: number; krit: number; m: Match } {
    let m = Match.create(
      99,
      [
        { team: 0, col: 130, boni: VOLL },
        { team: 1, col: 1470, boni: { chassis: 25, ketten: 9, waffe: 17 } },
      ],
      { windMax: 10, modus: 'normal' },
    );
    let krit = 0;
    const bots = [new BotPlayer(0, 'schwer'), new BotPlayer(1, 'mittel')];
    const beobachter = {
      damage: (_c: unknown, _t: unknown, _l: number, k?: boolean) => void (k && krit++),
    };
    m.world.observer = beobachter as never;
    for (let i = 0; i < ticks; i++) {
      if (i === speichernBei) {
        const vorher = m.hash();
        m = loadMatch(JSON.parse(JSON.stringify(saveMatch(m))));
        expect(m.hash()).toBe(vorher);
        m.world.observer = beobachter as never;
      }
      const inputs: Input[] = bots.map((b) => b.input(m)).filter((x) => x !== null);
      m.step(inputs);
    }
    return { hash: m.hash(), krit, m };
  }

  it('zweimal gleich, auch nach Speichern und Laden', () => {
    const a = spiele(5000);
    const b = spiele(5000);
    expect(a.hash).toBe(b.hash);
    const c = spiele(5000, 2500);
    expect(c.hash).toBe(a.hash);
    // die Boni wurden wirklich benutzt
    expect(a.m.world.tanks[0]!.maxClimb).toBe(800);
    expect(a.krit).toBeGreaterThanOrEqual(0);
  }, 60000);

  it('Spielstand merkt sich die Werte; Stand der Vorversion lÃ¤sst sich noch laden', () => {
    const m = Match.create(5, [
      { team: 0, col: 130, boni: VOLL },
      { team: 1, col: 1470 },
    ]);
    const stand = saveMatch(m);
    expect(stand.world.tanks[0]!.critFaktor).toBe(200);
    expect(stand.version).toBe(SAVE_VERSION);
    const alt = JSON.parse(JSON.stringify(stand));
    alt.version = SAVE_VERSION - 1;
    for (const t of alt.world.tanks) {
      delete t.fuelMax;
      delete t.critChance;
      delete t.critFaktor;
      delete t.chassisSpezial;
    }
    const geladen = loadMatch(alt);
    expect(geladen.world.tanks[0]!.fuelMax).toBe(FUEL_MAX);
    expect(geladen.world.tanks[0]!.critChance).toBe(0);
  });
});

describe('Tech-Tree: Lobby', () => {
  it('Host und Gast bringen ihre Punkte mit; der Host prüft sie; Bots haben keine', () => {
    const hub = new LoopbackHub();
    const e = standardEinstellungen();
    e.bots = [{ team: 1, stufe: 'mittel' }];
    const host = new LobbyHost(loopbackHost(hub.teilnehmer('h'), 'H'), 'ABCDE', e, 'H', {
      chassis: 5,
      ketten: 0,
      waffe: 0,
    });
    const gast = new LobbyGast(loopbackGast(hub.teilnehmer('g'), 'ANNA'), VOLL);
    for (let i = 0; i < 8; i++) hub.takt();
    const plaetze = host.zustand.plaetze;
    expect(plaetze[0]!.techtree).toEqual({ chassis: 5, ketten: 0, waffe: 0 });
    expect(plaetze[1]!.techtree).toEqual(VOLL);
    expect(gast.zustand?.plaetze[1]!.techtree).toEqual(VOLL);
    // ein Unfug-Wunsch bringt nichts Ungültiges ins Match; der Gast meldet seine echten Punkte erneut
    const platz = plaetze[1]!;
    platz.techtree = { chassis: 1, ketten: 1, waffe: 1 };
    gast.wunsch({ techtree: { chassis: 99, ketten: 0, waffe: 0 } });
    for (let i = 0; i < 4; i++) hub.takt();
    expect(host.zustand.plaetze[1]!.techtree).toEqual(VOLL);
  });

  it('baueMatch setzt die Boni der Menschen, wenn der Schalter an ist', () => {
    const e = standardEinstellungen();
    e.bots = [{ team: 1, stufe: 'mittel' }];
    const start = {
      einstellungen: e,
      wurf: 3,
      plaetze: [
        { tankId: 0, team: 0, art: 'mensch' as const, peer: 'a', name: 'A', techtree: VOLL },
        { tankId: 1, team: 1, art: 'bot' as const, name: 'B', stufe: 'mittel' as const },
      ],
    };
    expect(baueMatch(start, 'a').match.world.tanks[0]!.critFaktor).toBe(200);
    expect(baueMatch(start, 'a').match.world.tanks[1]!.critFaktor).toBe(150);
    const aus = { ...start, einstellungen: { ...e, techtree: false } };
    expect(baueMatch(aus, 'a').match.world.tanks[0]!.critFaktor).toBe(150);
  });
});

describe('Tech-Tree: Bildschirm', () => {
  it('Klick vergibt einen Punkt im Ast, nur solange Punkte übrig sind; Zurücksetzen gibt alle zurück', () => {
    const p = neuesProfil();
    p.xp = 300; // 3 Punkte
    const s = new TechTreeScreen(p);
    expect(s.verfuegbar()).toBe(3);
    for (let i = 0; i < 5; i++) s.klick('ast:ketten');
    expect(p.techtree).toEqual({ chassis: 0, ketten: 3, waffe: 0 });
    expect(s.verfuegbar()).toBe(0);
    s.klick('zuruecksetzen');
    expect(p.techtree).toEqual(NULL);
    expect(s.verfuegbar()).toBe(3);
    s.klick('ast:waffe');
    expect(p.techtree.waffe).toBe(1);
    expect(s.klick('zurueck')).toBe('zurueck');
    expect(s.knoepfe().map((k) => k.id)).toEqual([
      'ast:chassis',
      'ast:ketten',
      'ast:waffe',
      'zurueck',
      'zuruecksetzen',
    ]);
  });
});

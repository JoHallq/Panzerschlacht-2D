import { describe, expect, it } from 'vitest';
import { berechneFortschritt } from '../src/app/fortschritt';
import { Statistik } from '../src/app/statistik';
import { TRICK_MAX, TrickshotAnzeige } from '../src/app/trickshotAnzeige';
import { trickBonus } from '../src/app/trickshots';
import { neuesProfil } from '../src/profil/profil';
import { SUB_ONE, fire, type Projectile } from '../src/sim/projectile';
import { Rng } from '../src/sim/rng';
import { loadMatch, saveMatch } from '../src/sim/save';
import { createTank } from '../src/sim/tank';
import { DIRT, ROCK, ROCK_H, Terrain } from '../src/sim/terrain';
import { WEIT_AB, type TrickArt } from '../src/sim/trickshot';
import { Match } from '../src/sim/turn';
import { WEAPONS } from '../src/sim/weapons';
import { World } from '../src/sim/world';

const B = 1600;
const H = 900;
const BODEN = 700;

function eben(): Terrain {
  const t = new Terrain(B, H);
  for (let x = 0; x < B; x++) {
    for (let y = BODEN; y < H; y++) t.mask[y * B + x] = y >= H - ROCK_H ? ROCK : DIRT;
  }
  return t;
}

interface Meldung {
  shooter: number;
  arten: readonly TrickArt[];
  target: number;
  loss: number;
}

/** Welt mit Schütze (Panzer 0, Spalte 100) und Gegnern; sammelt die Trickshot-Meldungen. */
function welt(cols: number[], schuetze = 100): { w: World; meldungen: Meldung[] } {
  const terrain = eben();
  const tanks = [schuetze, ...cols].map((c, i) => createTank(i, i, c, terrain));
  const w = new World(1, terrain, tanks, new Rng(7));
  w.wind = 0;
  const meldungen: Meldung[] = [];
  w.observer = {
    trickshot: (shooter, arten, target, loss) =>
      meldungen.push({ shooter, arten, target: target.id, loss }),
  };
  return { w, meldungen };
}

/** Geschoss des Panzers 0 ohne Schwerkraft an (x, y) Pixel, Tempo (vx, vy) Pixel pro Tick. */
function geschoss(w: World, x: number, y: number, vx: number, vy = 0): Projectile {
  const [p] = fire(w.tanks[0]!, WEAPONS[0]!);
  p!.x = x * SUB_ONE;
  p!.y = y * SUB_ONE;
  p!.vx = vx * SUB_ONE;
  p!.vy = vy * SUB_ONE;
  p!.gravity = false;
  p!.windproof = true;
  p!.leftOwner = true;
  p!.startX = x;
  w.projectiles = [p!];
  return p!;
}

function lauf(w: World): void {
  for (let i = 0; i < 400 && w.projectiles.length > 0; i++) w.step();
}

describe('Trickshots erkennen', () => {
  it('ein normaler Treffer ist kein Trickshot', () => {
    const { w, meldungen } = welt([400]);
    geschoss(w, 300, 690, 10);
    lauf(w);
    expect(w.tanks[1]!.hp).toBeLessThan(200);
    expect(meldungen).toEqual([]);
  });

  it('Abpraller an der Randwand', () => {
    const { w, meldungen } = welt([200], 900);
    geschoss(w, 20, 690, -6);
    lauf(w);
    expect(meldungen.map((m) => m.arten)).toEqual([['abpraller']]);
    expect(meldungen[0]!.shooter).toBe(0);
    expect(meldungen[0]!.target).toBe(1);
    expect(meldungen[0]!.loss).toBeGreaterThan(0);
  });

  it('Abpraller am Bumper', () => {
    const { w, meldungen } = welt([500]);
    w.objekte.bumper.push({ art: 'strich', x: 300, y: 650, x2: 300, y2: 730, r: 0 });
    geschoss(w, 400, 690, -6);
    lauf(w);
    expect(meldungen.map((m) => m.arten)).toEqual([['abpraller']]);
  });

  it('Treffer durch ein x2-Feld', () => {
    const { w, meldungen } = welt([500]);
    w.objekte.felder.push({ id: 1, faktor: 2, x: 300, y: 690, r: 30 });
    geschoss(w, 200, 690, 10);
    lauf(w);
    expect(meldungen.map((m) => m.arten)).toEqual([['feld']]);
  });

  it('Treffer durchs Portal', () => {
    const { w, meldungen } = welt([700]);
    w.objekte.portale.push(
      { paar: 1, ende: 0, x: 300, y: 690, r: 12 },
      { paar: 1, ende: 1, x: 500, y: 690, r: 12 },
    );
    geschoss(w, 200, 690, 10);
    lauf(w);
    expect(meldungen.map((m) => m.arten)).toEqual([['portal']]);
  });

  it('Feld und Portal zusammen sind eine Kombi', () => {
    const { w, meldungen } = welt([700]);
    w.objekte.felder.push({ id: 1, faktor: 3, x: 250, y: 690, r: 30 });
    w.objekte.portale.push(
      { paar: 1, ende: 0, x: 300, y: 690, r: 12 },
      { paar: 1, ende: 1, x: 500, y: 690, r: 12 },
    );
    geschoss(w, 200, 690, 10);
    lauf(w);
    expect(meldungen.map((m) => m.arten)).toEqual([['kombi']]);
  });

  it('Weitschuss ab WEIT_AB Pixeln waagerecht', () => {
    const nah = welt([300 + WEIT_AB - 20], 50);
    geschoss(nah.w, 300, 690, 10);
    lauf(nah.w);
    expect(nah.meldungen).toEqual([]);
    const fern = welt([300 + WEIT_AB + 100], 50);
    geschoss(fern.w, 300, 690, 10);
    lauf(fern.w);
    expect(fern.meldungen.map((m) => m.arten)).toEqual([['weit']]);
  });

  it('Luftnummer: der Gegner fällt gerade', () => {
    const { w, meldungen } = welt([400]);
    w.tanks[1]!.vy = 2000;
    geschoss(w, 385, 690, 10);
    lauf(w);
    expect(meldungen.map((m) => m.arten)).toEqual([['luft']]);
  });

  it('mehrere Arten zugleich: Abpraller und Luftnummer', () => {
    const { w, meldungen } = welt([200], 900);
    w.tanks[1]!.vy = 2000;
    geschoss(w, 20, 690, -6);
    // bis zum Abprallen laufen, dann den Gegner fallen lassen
    for (let i = 0; i < 400 && w.projectiles.length > 0; i++) {
      w.tanks[1]!.vy = 2000;
      w.step();
    }
    expect(meldungen.map((m) => [...m.arten].sort())).toEqual([['abpraller', 'luft']]);
  });

  it('Treffer auf den eigenen Panzer oder Teamkollegen ist kein Trickshot', () => {
    const { w, meldungen } = welt([400]);
    w.tanks[1]!.team = 0;
    geschoss(w, 300, 690, 10);
    lauf(w);
    expect(meldungen).toEqual([]);
  });

  it('die Prüfsumme hängt nicht vom Merker ab', () => {
    const a = welt([400]);
    const b = welt([400]);
    const pa = geschoss(a.w, 300, 690, 10);
    geschoss(b.w, 300, 690, 10);
    pa.trick = 3;
    a.w.step();
    b.w.step();
    expect(a.w.hash()).toBe(b.w.hash());
  });

  it('der Merker übersteht Speichern und Laden mitten im Flug', () => {
    const m = Match.create(5, [
      { team: 0, col: 130 },
      { team: 1, col: 1470 },
    ]);
    const p = geschoss(m.world, 300, 690, 10);
    p.trick = 1;
    const kopie = loadMatch(JSON.parse(JSON.stringify(saveMatch(m))));
    expect(kopie.world.projectiles[0]!.trick).toBe(1);
    expect(kopie.hash()).toBe(m.hash());
  });
});

describe('Bonus-XP', () => {
  it('50 % je Art, Kombi 100 %, Arten addieren sich', () => {
    expect(trickBonus(['abpraller'], 40)).toBe(20);
    expect(trickBonus(['abpraller', 'luft'], 40)).toBe(40);
    expect(trickBonus(['kombi'], 40)).toBe(40);
    expect(trickBonus([], 40)).toBe(0);
  });

  const AUFBAU = [
    { team: 0, col: 130 },
    { team: 1, col: 1470 },
  ];

  it('Statistik zählt und Fortschritt addiert den Bonus mit dem XP-Multiplikator', () => {
    const m = Match.create(3, AUFBAU, { windMax: 0 });
    const s = new Statistik(m);
    s.von(0).ausgeteilt = 100;
    s.trickshot(0, ['weit', 'luft'], m.world.tanks[1]!, 50);
    expect(s.von(0).trickshots).toBe(1);
    const profil = neuesProfil();
    const e = berechneFortschritt(s, 'normal', 0, profil);
    expect(e.trickXp).toBe(50);
    expect(e.xp).toBe(150);
    // nur ausgeschlossene Waffen, die man auch hat, kosten XP (4.3)
    profil.freigeschaltet = [1, 2];
    profil.ausgeschlossen = [1, 2];
    const abzug = berechneFortschritt(s, 'normal', 0, profil);
    expect(abzug.trickXp).toBe(47);
    expect(abzug.xp).toBe(94 + 47);
  });

  it('im Training gibt es keinen Bonus', () => {
    const m = Match.create(3, AUFBAU, { windMax: 0 });
    const s = new Statistik(m);
    s.trickshot(0, ['abpraller'], m.world.tanks[1]!, 50);
    const e = berechneFortschritt(s, 'training', 0, neuesProfil());
    expect(e.trickXp).toBe(0);
    expect(e.xp).toBe(0);
  });
});

describe('Schriftzug-Zustand', () => {
  it('blendet nach der Dauer aus und zeigt höchstens TRICK_MAX', () => {
    const a = new TrickshotAnzeige();
    a.neu(['abpraller', 'luft', 'weit', 'feld', 'portal'], 10);
    expect(a.sichtbar(20)).toHaveLength(TRICK_MAX);
    expect(a.sichtbar(10_000)).toEqual([]);
  });
});

import { describe, expect, it } from 'vitest';
import type { Ereignis } from '../src/app/ereignisse';
import { Partikeleffekte, SCHRITT_MAX } from '../src/render/partikel/effekte';
import { Himmel, SCHNUPPE_DAUER } from '../src/render/partikel/himmel';
import { PARTIKEL_MAX, Partikelsystem } from '../src/render/partikel/system';
import { Wackeln, WACKELN_DAUER, WACKELN_MAX } from '../src/render/partikel/wackeln';
import { Match } from '../src/sim/turn';
import { waffeNamens } from '../src/sim/weapons';
import type { App } from '../src/ui/app';

const AUFBAU = [
  { team: 0, col: 200 },
  { team: 1, col: 900 },
];

/** Gleichmäßiger, fester Zufall für wiederholbare Tests. */
function zaehlZufall(): () => number {
  let i = 0;
  return () => ((i++ * 0.6180339887) % 1) * 0.999;
}

/** Nur was die Effekte von der App brauchen. */
function attrappe(): App {
  const match = Match.create(5, AUFBAU, { windMax: 0 });
  const spieler = {
    ansicht: (t: { x: number; y: number }) => ({
      x: t.x / 1000,
      y: t.y / 1000,
      neigung: 0,
      rohrWinkel: 1,
      seite: 'enemy',
      blick: 1,
    }),
  };
  return { match, spieler, bildschirm: 'match', online: null, neuesImMatch: [] } as unknown as App;
}

/** Ein Bild mit diesen Ereignissen; danach ist die Liste wieder leer. */
function bild(p: Partikeleffekte, app: App, jetzt: number, ereignisse: Ereignis[] = []): void {
  app.neuesImMatch = ereignisse;
  p.aktualisiere(app, jetzt);
  app.neuesImMatch = [];
}

function endlich(p: Partikeleffekte): boolean {
  return p.system.liste.every((q) =>
    [q.x, q.y, q.vx, q.vy, q.alter, q.dauer, q.groesse, q.dreh].every(Number.isFinite),
  );
}

const boden = (app: App, x: number): number => app.match.world.terrain.surfaceY(x);

describe('Partikelsystem', () => {
  it('hält den Höchstbestand, die ältesten fallen weg', () => {
    const s = new Partikelsystem();
    for (let i = 0; i < PARTIKEL_MAX + 50; i++) {
      s.neu({ art: 'funke', x: i, y: 0, dauer: 1, farbe: '#fff' });
    }
    expect(s.anzahl()).toBe(PARTIKEL_MAX);
    expect(Math.min(...s.liste.map((p) => p.x))).toBe(50);
  });

  it('Partikel warten, bewegen sich und verschwinden', () => {
    const s = new Partikelsystem(4);
    const p = s.neu({ art: 'funke', x: 0, y: 0, vx: 100, alter: -0.1, dauer: 0.2, farbe: '#fff' });
    s.schritt(0.05);
    expect(p.x).toBe(0);
    s.schritt(0.1);
    expect(p.x).toBeGreaterThan(0);
    s.schritt(1);
    expect(s.anzahl()).toBe(0);
  });
});

describe('Partikeleffekte', () => {
  it('Ereignisse erzeugen die passenden Partikel', () => {
    const faelle: [Ereignis, string[]][] = [
      [
        {
          art: 'schuss',
          x: 200,
          y: 300,
          vx: 3,
          vy: -3,
          owner: 0,
          weapon: waffeNamens('Knallerbse').id,
        },
        ['blitz', 'funke', 'rauch'],
      ],
      [{ art: 'teil', x: 5, y: 5, weapon: 1, owner: 0 }, ['rauch', 'funke']],
      [{ art: 'wand', side: -1, y: 300 }, ['funke']],
      [{ art: 'schaden', tankId: 1, wert: 20, krit: false }, ['funke']],
      [{ art: 'kiste', tankId: 1 }, ['kreuz']],
      [{ art: 'zerstoert', tankId: 1 }, ['truemmer', 'rauch', 'glut', 'funke']],
    ];
    for (const [ereignis, arten] of faelle) {
      const app = attrappe();
      const p = new Partikeleffekte(zaehlZufall());
      bild(p, app, 0, [ereignis]);
      for (const art of arten) {
        expect(p.system.anzahl(art as 'funke'), `${ereignis.art}: ${art}`).toBeGreaterThan(0);
      }
      expect(endlich(p)).toBe(true);
    }
  });

  it('Erdbrocken nur, wo Boden ist', () => {
    const app = attrappe();
    const p = new Partikeleffekte(zaehlZufall());
    bild(p, app, 0, [{ art: 'explosion', x: 600, y: 40, r: 30 }]);
    expect(p.system.anzahl('splitter')).toBe(0);
    expect(p.system.anzahl('funke')).toBeGreaterThan(0);
    bild(p, app, 16, [{ art: 'explosion', x: 600, y: boden(app, 600), r: 30 }]);
    expect(p.system.anzahl('splitter')).toBeGreaterThan(0);
  });

  it('eine Salve im selben Bild gibt nur einen Blitz', () => {
    const app = attrappe();
    const p = new Partikeleffekte(zaehlZufall());
    const schuss: Ereignis = { art: 'schuss', x: 0, y: 0, vx: 1, vy: 0, owner: 0, weapon: 1 };
    bild(p, app, 0, Array<Ereignis>(20).fill(schuss));
    expect(p.system.anzahl('blitz')).toBe(1);
  });

  it('steht in der Pause, leert bei neuem Match, bleibt endlich und begrenzt', () => {
    const app = attrappe();
    const p = new Partikeleffekte(zaehlZufall());
    const viele: Ereignis[] = Array.from({ length: 48 }, (_, i) => ({
      art: 'explosion',
      x: 20 + i * 30,
      y: boden(app, 20 + i * 30),
      r: i % 2 === 0 ? 0 : 60,
    }));
    bild(p, app, 0, viele);
    bild(p, app, 16);
    expect(p.system.anzahl()).toBeLessThanOrEqual(PARTIKEL_MAX);
    expect(endlich(p)).toBe(true);

    app.bildschirm = 'pause';
    const vorher = JSON.stringify(p.system.liste);
    bild(p, app, 500);
    expect(JSON.stringify(p.system.liste)).toBe(vorher);

    // nach einem Hänger höchstens ein kurzer Schritt
    app.bildschirm = 'match';
    const q = p.system.liste.find((t) => t.dauer > 0 && t.alter > 0)!;
    const alter = q.alter;
    bild(p, app, 60000);
    expect(q.alter - alter).toBeCloseTo(SCHRITT_MAX);

    app.match = Match.create(6, AUFBAU, { windMax: 0 });
    bild(p, app, 60016);
    expect(p.system.anzahl()).toBe(0);
    expect(p.wackeln.amplitude).toBe(0);
  });

  it('wackelt erst ab großen Explosionen', () => {
    const app = attrappe();
    const p = new Partikeleffekte(zaehlZufall());
    bild(p, app, 0, [{ art: 'explosion', x: 600, y: 40, r: 26 }]);
    expect(p.wackeln.amplitude).toBe(0);
    bild(p, app, 16, [{ art: 'explosion', x: 600, y: 40, r: 49 }]);
    expect(p.wackeln.amplitude).toBeGreaterThan(0);
  });
});

describe('Wackeln', () => {
  it('bleibt begrenzt, summiert sich nicht und klingt ab', () => {
    const w = new Wackeln();
    for (let i = 0; i < 50; i++) w.stoss(100);
    expect(w.amplitude).toBe(WACKELN_MAX);
    for (let t = 0; t <= WACKELN_DAUER; t += 1 / 60) {
      w.schritt(1 / 60);
      const v = w.versatz();
      expect(Math.abs(v.x)).toBeLessThanOrEqual(WACKELN_MAX);
      expect(Math.abs(v.y)).toBeLessThanOrEqual(WACKELN_MAX);
    }
    expect(WACKELN_DAUER).toBeLessThan(0.4);
    expect(w.amplitude).toBe(0);
  });
});

describe('Himmel', () => {
  it('ab und zu eine Sternschnuppe, die wieder verschwindet', () => {
    const h = new Himmel(1600, zaehlZufall());
    let sichtbar = 0;
    let bilder = 0;
    for (let t = 0; t < 120; t += 0.05, bilder++) if (h.schnuppeBei(t)) sichtbar += 0.05;
    expect(sichtbar).toBeGreaterThan(SCHNUPPE_DAUER);
    expect(sichtbar / (bilder * 0.05)).toBeLessThan(0.15);
  });
});

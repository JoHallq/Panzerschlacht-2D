import { describe, expect, it } from 'vitest';
import { BotPlayer, evaluateShot, planShot } from '../src/bot/bot';
import { matchDerMission } from '../src/karriere/missionsMatch';
import { MISSIONEN } from '../src/karriere/missionen';
import { onlineEinstellungen } from '../src/net/lobbyGemeinsam';
import { PROTOKOLL } from '../src/net/protokoll';
import { creatorLayout } from '../src/render/creatorLayout';
import { LICHT_PANZER, lichter } from '../src/render/nacht';
import { MAPS } from '../src/sim/maps';
import { fire, stepProjectile, type Projectile } from '../src/sim/projectile';
import { loadMatch, saveMatch } from '../src/sim/save';
import { applyGravity } from '../src/sim/tank';
import { KEINE_BONI } from '../src/sim/techtree';
import { Match } from '../src/sim/turn';
import { weapon } from '../src/sim/weapons';
import type { Input } from '../src/sim/world';
import { Creator } from '../src/ui/creator';
import { bereinigen, matchAus, standardEinstellungen } from '../src/ui/einstellungen';

const PAAR = [
  { team: 0, col: 130 },
  { team: 1, col: 1470 },
];

function eingaben(m: Match, bots: BotPlayer[]): Input[] {
  return bots.map((b) => b.input(m)).filter((x): x is Input => x !== null);
}

/** Höhe und Weite eines Schusses mit 45° und Kraft 50 nach ticks Ticks. */
function flug(m: Match, ticks: number): Projectile {
  const t = m.world.tanks[0]!;
  t.angle = 450;
  t.power = 50;
  const p = fire(t, weapon(0))[0]!;
  for (let i = 0; i < ticks; i++) stepProjectile(p, m.world.terrain, [], m.world.wind);
  return p;
}

describe('Mond', () => {
  it('halbe Schwerkraft, kein Wind', () => {
    const normal = Match.create(3, PAAR, { windMax: 0 });
    const mond = Match.create(3, PAAR, { windMax: 20, umgebung: 'mond' });
    expect(mond.world.wind).toBe(0);
    expect(mond.windMax).toBe(0);
    const a = flug(normal, 20);
    const b = flug(mond, 20);
    expect(b.x).toBe(a.x);
    expect(a.vy - b.vy).toBe(20 * 127);
  });

  it('Panzer fallen nur halb so schnell', () => {
    const fallTicks = (umgebung: 'normal' | 'mond'): number => {
      const m = Match.create(3, PAAR, { umgebung });
      const t = m.world.tanks[0]!;
      t.y -= 200 * 256;
      let n = 0;
      do {
        applyGravity(t, m.world.terrain);
        n++;
      } while (t.vy > 0);
      return n;
    };
    expect(fallTicks('mond')).toBeGreaterThan(fallTicks('normal') * 1.3);
  });

  it('Bots finden auf jeder Map einen Treffer, auch bei voller Entfernung', () => {
    MAPS.forEach((map, i) => {
      const m = Match.create(i + 1, PAAR, { umgebung: 'mond', map: map.params });
      const plan = planShot(m.world, m.current);
      const t = m.world.tank(m.current)!;
      expect(plan.score, map.id).toBeGreaterThan(0);
      expect(
        evaluateShot(m.world, t, plan.angle, plan.power, weapon(plan.weaponId)),
      ).toBeGreaterThan(0);
    });
  }, 120000);

  it('Speichern und Laden mitten im Match rechnet gleich weiter', () => {
    const m = Match.create(99, PAAR, { umgebung: 'mond', windMax: 10 });
    const bots = [new BotPlayer(0, 'schwer'), new BotPlayer(1, 'mittel')];
    for (let i = 0; i < 600 || m.world.projectiles.length === 0; i++) m.step(eingaben(m, bots));
    const m2 = loadMatch(JSON.parse(JSON.stringify(saveMatch(m))));
    expect(m2.world.umgebung).toBe('mond');
    expect(m2.world.terrain.mond).toBe(true);
    expect(m2.hash()).toBe(m.hash());
    for (let i = 0; i < 1500; i++) {
      const e = eingaben(m, bots);
      m.step(e);
      m2.step(e);
    }
    expect(m2.hash()).toBe(m.hash());
  }, 60000);
});

describe('Nacht', () => {
  it('ändert nur die Anzeige, steht aber in Spielstand und Prüfsumme', () => {
    const lauf = (umgebung: 'normal' | 'nacht'): Match => {
      const m = Match.create(11, PAAR, { umgebung, windMax: 8 });
      const bots = [new BotPlayer(0, 'unmoeglich'), new BotPlayer(1, 'unmoeglich')];
      for (let i = 0; i < 400; i++) m.step(eingaben(m, bots));
      return m;
    };
    const a = lauf('normal');
    const b = lauf('nacht');
    expect(b.world.tanks).toEqual(a.world.tanks);
    expect(b.hash()).not.toBe(a.hash());
    const geladen = loadMatch(JSON.parse(JSON.stringify(saveMatch(b))));
    expect(geladen.world.umgebung).toBe('nacht');
    expect(geladen.hash()).toBe(b.hash());
    expect(saveMatch(a).world.umgebung).toBeUndefined();
  }, 60000);

  it('Licht um den eigenen Panzer und um Explosionen, die wieder verlöschen', () => {
    const m = Match.create(11, PAAR, { umgebung: 'nacht' });
    const grund = lichter(m.world, null).length;
    expect(lichter(m.world, { x: 100, y: 200 })).toContainEqual({
      x: 100,
      y: 200,
      r: LICHT_PANZER,
      staerke: 1,
    });
    m.world.explodeAt({ radius: 40, damage: 0, terrain: 'none' }, 800, 400, { shooter: 0 });
    const hell = lichter(m.world, null);
    expect(hell).toHaveLength(grund + 1);
    expect(hell.at(-1)!.r).toBeGreaterThan(LICHT_PANZER);
    m.world.tick += 30;
    expect(lichter(m.world, null).at(-1)!.staerke).toBeLessThan(0.5);
  });
});

describe('Einstellungen: Umgebung und Lava', () => {
  it('alte Einstellungen bekommen die Standardwerte, falsche werden begrenzt', () => {
    const alt = bereinigen({});
    expect([alt.umgebung, alt.lavaAb]).toEqual(['normal', 0]);
    expect(bereinigen({ umgebung: 'mars' as never, lavaAb: 1 }).umgebung).toBe('normal');
    expect(bereinigen({ lavaAb: 1 }).lavaAb).toBe(3);
    expect(bereinigen({ lavaAb: 99 }).lavaAb).toBe(30);
    expect(bereinigen({ lavaAb: -4 }).lavaAb).toBe(3);
    expect(bereinigen({ umgebung: 'nacht', lavaAb: 0 })).toMatchObject({
      umgebung: 'nacht',
      lavaAb: 0,
    });
  });

  it('Game Creator: Umgebung reihum, Lava AUS / 3 bis 30', () => {
    const c = new Creator(standardEinstellungen());
    c.klick('umgebung:+');
    expect(c.e.umgebung).toBe('mond');
    c.klick('umgebung:+');
    c.klick('umgebung:+');
    expect(c.e.umgebung).toBe('normal');
    c.klick('lava:+');
    expect(c.e.lavaAb).toBe(3);
    c.klick('lava:+');
    expect(c.e.lavaAb).toBe(4);
    c.klick('lava:-');
    c.klick('lava:-');
    expect(c.e.lavaAb).toBe(0);
    for (let i = 0; i < 40; i++) c.klick('lava:+');
    expect(c.e.lavaAb).toBe(30);
  });

  it('Wind ist auf dem Mond wirkungslos, Lava im Punkte-Modus und Training', () => {
    const e = standardEinstellungen();
    const zeile = (feld: string) => creatorLayout(e).zeilen.find((z) => z.feld === feld)!;
    e.lavaAb = 5;
    expect(zeile('wind').aus).toBe(false);
    expect(zeile('lava')).toMatchObject({ aus: false, wert: '5' });
    e.umgebung = 'mond';
    expect(zeile('wind').aus).toBe(true);
    expect(creatorLayout(e).knoepfe.some((k) => k.id.startsWith('wind:'))).toBe(false);
    for (const spielart of ['punkte', 'training'] as const) {
      e.spielart = spielart;
      expect(zeile('lava').aus).toBe(true);
      expect(matchAus(e, 5).world.lava.ab).toBe(0);
    }
    e.spielart = 'juggernaut';
    expect(matchAus(e, 5).world.lava.ab).toBe(5);
    expect(matchAus(e, 5).world.umgebung).toBe('mond');
  });

  it('die neuen Zeilen liegen im Rahmen und überlappen nichts', () => {
    const l = creatorLayout(standardEinstellungen());
    const felder = [...l.knoepfe.map((k) => k.feld), ...l.zeilen.map((z) => z.wertFeld)];
    for (const f of felder) expect(f.x + f.b).toBeLessThanOrEqual(1520);
    felder.forEach((a, i) =>
      felder.slice(i + 1).forEach((b) => {
        const frei = a.x + a.b <= b.x || b.x + b.b <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y;
        expect(frei, JSON.stringify([a, b])).toBe(true);
      }),
    );
  });

  it('online werden beide übertragen; Karriere und Protokoll', () => {
    const e = standardEinstellungen();
    e.umgebung = 'nacht';
    e.lavaAb = 6;
    expect(onlineEinstellungen(e)).toMatchObject({ umgebung: 'nacht', lavaAb: 6 });
    expect(PROTOKOLL).toBe(15);
    for (const mission of MISSIONEN) {
      const w = matchDerMission(mission, KEINE_BONI, [0]).world;
      // Umgebung und Lava kommen allein aus der Mission (Mond und Nacht: eigene Gebiete)
      const { umgebung, lavaAb } = mission.einstellungen;
      expect([w.umgebung, w.lava.ab], mission.id).toEqual([umgebung, lavaAb]);
      if (mission.gebiet < 3) expect([umgebung, lavaAb]).toEqual(['normal', 0]);
    }
  });
});

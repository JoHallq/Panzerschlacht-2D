import { describe, expect, it } from 'vitest';
import { fire, impactDamage } from '../src/sim/projectile';
import { tankFoot } from '../src/sim/tank';
import { FAR_DISTANCE, WEAPONS, waffeNamens } from '../src/sim/weapons';
import { BODEN, bisRuhe, ende, fallAufPanzer, schuss, welt } from './waffen-hilfe';

/** Waffen aus Paket 1 (Schritt 2.4): jede Stufe prüft ihren Ablauf. */

describe('Paket 1: Daten', () => {
  const familien = [
    ['Knallerbse', ['Knallerbse', 'Kanonenkugel', 'Brummbrocken', 'Dicker Brummer']],
    ['Dreierpack', ['Dreierpack', 'Handvoll', 'Elferrat', 'Kugelregen']],
    ['Hüpfer', ['Hüpfer', 'Dreisprung', 'Gummiknall', 'Flummi-Finale']],
    ['Beule', ['Beule', 'Riesenbeule']],
    ['Erbsenpistole', ['Erbsenpistole', 'Spatzenschreck', 'Wüstenfalke']],
    ['Rinnsal', ['Rinnsal', 'Bächlein', 'Strömung', 'Sintflut']],
    ['Dauerfeuer', ['Dauerfeuer', 'Schrotladung', 'Salvenspucker', 'Kugelmühle']],
    ['Adlerauge', ['Adlerauge']],
  ] as const;

  it('Familien und Stufen stimmen, Reihenfolge Familie für Familie', () => {
    for (const [familie, stufen] of familien) {
      stufen.forEach((name, i) => {
        const w = waffeNamens(name);
        expect(w.familie).toBe(familie);
        expect(w.stufe).toBe(i + 1);
        if (i > 0) expect(w.id).toBe(waffeNamens(stufen[i - 1]!).id + 1);
      });
    }
    expect(WEAPONS[0]!.name).toBe('Knallerbse');
  });
});

describe('Knallerbse-Familie: ein Projektil, eine Explosion, Krater mit ihrem Radius', () => {
  it.each([
    ['Knallerbse', 26, 10],
    ['Kanonenkugel', 34, 20],
    ['Brummbrocken', 49, 30],
    ['Dicker Brummer', 65, 40],
  ])('%s: Radius %i, Schaden %i', (name, radius, schaden) => {
    const waffe = waffeNamens(name);
    expect(waffe.radius).toBe(radius);
    expect(waffe.damage).toBe(schaden);
    const w = welt([200]);
    expect(schuss(w, name, 450, 60)).toBe(1);
    const e = ende(w.trails.get(0)![0]!);
    expect(w.terrain.surfaceY(e.x)).toBeGreaterThan(BODEN + radius / 2);
    expect(w.terrain.surfaceY(e.x + radius + 2)).toBe(BODEN);
    expect(w.terrain.surfaceY(e.x - radius - 2)).toBe(BODEN);
  });

  it.each(['Knallerbse', 'Kanonenkugel', 'Brummbrocken', 'Dicker Brummer'])(
    '%s: am Panzer Schaden, aber kein Krater (keine Sprengwaffe)',
    (name) => {
      const r = fallAufPanzer(name);
      expect(r.schaden).toBe(waffeNamens(name).damage);
      expect(r.boden).toBe(r.vorher);
    },
  );
});

describe('Dreierpack-Familie: Fächer, Schaden steigt mit der Flugweite', () => {
  it.each([
    ['Dreierpack', 3, 8, 20],
    ['Handvoll', 5, 8, 20],
    ['Elferrat', 11, 4, 10],
    ['Kugelregen', 25, 2, 6],
  ])('%s: %i Projektile, Schaden %i bis %i', (name, anzahl, nah, fern) => {
    const waffe = waffeNamens(name);
    const w = welt([200]);
    expect(fire(w.tanks[0]!, waffe).length).toBe(anzahl);
    expect(schuss(w, name, 450, 60)).toBe(anzahl);
    expect(w.trails.get(0)!.length).toBe(anzahl);
    const p = fire(w.tanks[0]!, waffe)[0]!;
    expect(impactDamage(p, p.startX)).toBe(nah);
    expect(impactDamage(p, p.startX + FAR_DISTANCE)).toBe(fern);
    expect(impactDamage(p, p.startX + FAR_DISTANCE / 2)).toBe(Math.floor((nah + fern) / 2));
  });

  it('der Fächer wird mit der Stufe dichter: der kleinste Radius gehört dem Kugelregen', () => {
    const radien = ['Dreierpack', 'Handvoll', 'Elferrat', 'Kugelregen'].map(
      (n) => waffeNamens(n).radius,
    );
    expect(radien).toEqual([...radien].sort((a, b) => b - a));
  });

  it('Treffer am Panzer: Schaden, aber kein Krater', () => {
    for (const name of ['Dreierpack', 'Handvoll', 'Elferrat', 'Kugelregen']) {
      const r = fallAufPanzer(name);
      expect(r.schaden).toBeGreaterThan(0);
      expect(r.boden).toBe(r.vorher);
    }
  });
});

describe('Hüpfer-Familie: prallt harmlos ab, explodiert beim nächsten Bodenkontakt', () => {
  it.each([
    ['Hüpfer', 1, 40, 30],
    ['Dreisprung', 3, 40, 45],
    ['Gummiknall', 5, 40, 60],
    ['Flummi-Finale', 7, 40, 75],
  ])('%s: %i Abpraller, Radius %i, Schaden %i', (name, abpraller, radius, schaden) => {
    const waffe = waffeNamens(name);
    expect(waffe.bounces).toBe(abpraller);
    expect(waffe.radius).toBe(radius);
    expect(waffe.damage).toBe(schaden);
    expect(waffe.blastOnTank).toBe(true);
    const w = welt([200]);
    w.step([{ tankId: 0, move: 0, angle: 450, power: 40, weaponId: waffe.id, confirm: true }]);
    const p = w.projectiles[0]!;
    const version = w.terrain.version;
    let abgeprallt = 0;
    let explosionen = 0;
    for (let i = 0; i < 6000 && !w.isQuiet(); i++) {
      const vorher = p.bouncesLeft;
      const anzahl = w.explosions.length;
      w.step();
      if (p.bouncesLeft < vorher) {
        abgeprallt++;
        // der Abpraller gräbt nichts
        expect(w.terrain.version).toBe(version);
      }
      if (w.explosions.length > anzahl) explosionen++;
    }
    expect(abgeprallt).toBe(abpraller);
    expect(explosionen).toBe(1);
    const e = ende(w.trails.get(0)![0]!);
    expect(w.terrain.surfaceY(e.x)).toBeGreaterThan(BODEN + radius / 2);
  });

  it.each(['Hüpfer', 'Dreisprung', 'Gummiknall', 'Flummi-Finale'])(
    '%s sprengt am Panzer einen Krater',
    (name) => {
      const r = fallAufPanzer(name);
      expect(r.schaden).toBe(waffeNamens(name).damage);
      expect(r.boden).toBeLessThan(r.vorher);
    },
  );
});

describe('Beule-Familie: baut einen Hügel auf', () => {
  it.each([
    ['Beule', 66, 20],
    ['Riesenbeule', 112, 30],
  ])('%s: Hügel mit Radius %i, Schaden %i', (name, radius, schaden) => {
    const w = welt([200]);
    schuss(w, name, 450, 60);
    const e = ende(w.trails.get(0)![0]!);
    expect(w.terrain.surfaceY(e.x)).toBeLessThan(BODEN - radius / 2);
    expect(w.terrain.surfaceY(e.x + radius + 3)).toBe(BODEN);
    const r = fallAufPanzer(name);
    expect(r.schaden).toBe(schaden);
    expect(r.boden).toBeGreaterThan(r.vorher);
  });
});

describe('Erbsenpistole-Familie: gerade Schüsse ohne Schwerkraft, Gelände bleibt heil', () => {
  it.each([
    ['Erbsenpistole', 3, 10],
    ['Spatzenschreck', 5, 8],
    ['Wüstenfalke', 3, 18],
  ])('%s: %i Schüsse à %i Schaden, alle treffen', (name, schuesse, schaden) => {
    const w = welt([200, 600], 20);
    const version = w.terrain.version;
    expect(schuss(w, name, 0, 10)).toBe(schuesse);
    const spuren = w.trails.get(0)!;
    expect(spuren.length).toBe(schuesse);
    for (const s of spuren) {
      const ys = s.filter((_, i) => i % 2 === 1);
      expect(Math.max(...ys) - Math.min(...ys)).toBeLessThanOrEqual(1);
    }
    expect(w.tanks[1]!.hp).toBe(200 - schuesse * schaden);
    expect(w.terrain.version).toBe(version);
  });

  it('die Schüsse starten nacheinander, schnellere Stufen dichter', () => {
    for (const [name, abstand] of [
      ['Erbsenpistole', 8],
      ['Spatzenschreck', 6],
      ['Wüstenfalke', 8],
    ] as const) {
      const w = welt([200]);
      const waffe = waffeNamens(name);
      const ps = fire(w.tanks[0]!, waffe);
      expect(ps[1]!.wait - ps[0]!.wait).toBe(abstand);
      expect(ps[ps.length - 1]!.wait).toBe((waffe.count - 1) * abstand);
    }
  });
});

describe('Rinnsal-Familie: viele kleine Wasserprojektile, Gelände bleibt heil', () => {
  it.each([
    ['Rinnsal', 20, 2, 4, 450, 60],
    ['Bächlein', 20, 2, 6, 450, 60],
    ['Strömung', 20, 3, 8, 500, 60],
    ['Sintflut', 48, 1, 3, 100, 80],
  ])('%s: %i Tropfen, Schaden %i bis %i', (name, anzahl, nah, fern, winkel, kraft) => {
    const waffe = waffeNamens(name);
    expect(waffe.count).toBe(anzahl);
    expect(waffe.terrain).toBe('none');
    const w = welt([200]);
    const version = w.terrain.version;
    expect(schuss(w, name, winkel, kraft)).toBe(anzahl);
    expect(w.terrain.version).toBe(version);
    const p = fire(w.tanks[0]!, waffe)[0]!;
    expect(impactDamage(p, p.startX)).toBe(nah);
    expect(impactDamage(p, p.startX + FAR_DISTANCE)).toBe(fern);
  });

  it('die Sintflut: alle Tropfen zugleich, gleicher Winkel, gestaffelte Kraft', () => {
    const w = welt([200]);
    const ps = fire(w.tanks[0]!, waffeNamens('Sintflut'));
    expect(ps.every((p) => p.wait === 0)).toBe(true);
    const vx = ps.map((p) => p.vx);
    expect(vx.every((v, i) => i === 0 || v > vx[i - 1]!)).toBe(true);
    // gleicher Winkel: das Verhältnis bleibt; die Mitte hat die gewählte Kraft
    for (const p of ps) expect(p.vy / p.vx).toBeCloseTo(ps[0]!.vy / ps[0]!.vx, 2);
    const normal = fire(w.tanks[0]!, waffeNamens('Knallerbse'))[0]!;
    expect(Math.abs((vx[23]! + vx[24]!) / 2 - normal.vx)).toBeLessThanOrEqual(2);
    expect(vx[47]! / vx[0]!).toBeCloseTo(1.047 / 0.953, 2);
  });

  it('Wasser trifft den Panzer mit seinem Schaden, ohne Krater', () => {
    for (const name of ['Rinnsal', 'Bächlein', 'Strömung', 'Sintflut']) {
      const r = fallAufPanzer(name);
      expect(r.schaden).toBeGreaterThan(0);
      expect(r.boden).toBe(r.vorher);
    }
  });
});

describe('Dauerfeuer-Familie: viele Kugeln mit starker Streuung', () => {
  it.each([
    ['Dauerfeuer', 10, 2, 5, 26],
    ['Schrotladung', 14, 2, 6, 26],
    ['Salvenspucker', 18, 3, 7, 7],
    ['Kugelmühle', 40, 2, 4, 4],
  ])('%s: %i Kugeln, Schaden %i bis %i, Radius %i', (name, anzahl, nah, fern, radius) => {
    const waffe = waffeNamens(name);
    expect(waffe.count).toBe(anzahl);
    expect(waffe.radius).toBe(radius);
    const w = welt([200]);
    const version = w.terrain.version;
    expect(schuss(w, name, 450, 50)).toBe(anzahl);
    expect(w.terrain.version).toBeGreaterThan(version);
    const p = fire(w.tanks[0]!, waffe)[0]!;
    expect(impactDamage(p, p.startX)).toBe(nah);
    expect(impactDamage(p, p.startX + FAR_DISTANCE)).toBe(fern);
  });

  it('Schrotladung kommt auf einmal, die anderen als Salve', () => {
    const w = welt([200]);
    const wartet = (n: string): number[] => fire(w.tanks[0]!, waffeNamens(n)).map((p) => p.wait);
    expect(new Set(wartet('Schrotladung'))).toEqual(new Set([0]));
    expect(wartet('Dauerfeuer')[9]).toBe(18);
    // drei Salven zu je sechs Kugeln, dazwischen Pause
    const spucker = wartet('Salvenspucker');
    const pausen = spucker.slice(1).map((t, i) => t - spucker[i]!);
    expect(pausen.map((p, i) => (p > 2 ? i + 1 : 0)).filter((i) => i > 0)).toEqual([6, 12]);
    expect(pausen[5]).toBe(26);
    expect(wartet('Kugelmühle')[39]).toBe(39);
  });

  it('die Kugelmühle gräbt eine steile Grube, viel tiefer als ihr Radius', () => {
    const tiefe = (name: string): number => {
      const w = welt([200]);
      schuss(w, name, 450, 50);
      let tief = 0;
      for (let x = 0; x < 1600; x++) tief = Math.max(tief, w.terrain.surfaceY(x) - BODEN);
      return tief;
    };
    expect(tiefe('Kugelmühle')).toBeGreaterThan(3 * waffeNamens('Kugelmühle').radius);
  });
});

describe('Adlerauge: winziger Radius, Schaden steigt mit der Entfernung', () => {
  it('ein Schuss, eine kleine Explosion, Gelände bleibt heil', () => {
    const waffe = waffeNamens('Adlerauge');
    expect(waffe.radius).toBeLessThanOrEqual(6);
    const w = welt([200]);
    const version = w.terrain.version;
    expect(schuss(w, 'Adlerauge', 450, 60)).toBe(1);
    expect(w.terrain.version).toBe(version);
    const p = fire(w.tanks[0]!, waffe)[0]!;
    expect(impactDamage(p, p.startX)).toBe(40);
    expect(impactDamage(p, p.startX + FAR_DISTANCE)).toBe(100);
  });

  it('trifft ein weit entferntes Ziel mit hohem Schaden', () => {
    const w = welt([200, 1100]);
    w.tanks[1]!.armor = 0;
    // Flugweite steigt mit Kraft; Ziel direkt im Fluge treffen: Geschoss senkrecht über dem Ziel fallen lassen
    const p = fire(w.tanks[0]!, waffeNamens('Adlerauge'))[0]!;
    p.x = 1100 * 4096;
    p.y = (tankFoot(w.tanks[1]!) - 40) * 4096;
    p.vx = 0;
    p.vy = 0;
    p.leftOwner = true;
    w.projectiles.push(p);
    bisRuhe(w);
    const verlust = w.tanks[1]!.maxHp - w.tanks[1]!.hp;
    expect(1100 - p.startX).toBeGreaterThanOrEqual(FAR_DISTANCE);
    expect(verlust).toBe(100);
  });
});

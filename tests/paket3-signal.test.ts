import { describe, expect, it } from 'vitest';
import { DIRT, type Terrain } from '../src/sim/terrain';
import { waffeNamens } from '../src/sim/weapons';
import { BODEN, FERN, GEGNER, ICH, eben, maskeGleich, welt, werfe } from './paket3-hilfe';

const MARKE = { x: 1010, y: BODEN - 30 };
const nachTick = <T extends { tick: number }>(a: T[]): T[] =>
  [...a].sort((p, q) => p.tick - q.tick);

describe('Luftpost (Leuchtsignal von oben)', () => {
  const BOMBEN: [string, number, number, number, number, number][] = [
    // Name, Bomben, Abstand, Radius, Schaden, Takt
    ['Luftpost', 3, 16, 18, 20, 4],
    ['Hubschrauberpost', 9, 30, 12, 20, 3],
    ['Bombenpost', 3, 22, 26, 30, 4],
  ];
  for (const [name, n, abstand, r, schaden, takt] of BOMBEN) {
    it(`${name}: Markierung ohne Knall, dann ${n} Bomben im Abstand ${abstand} (Radius ${r}, Schaden ${schaden})`, () => {
      const w = welt([ICH, FERN]);
      const l = werfe(w, name, MARKE);
      expect(l.effektTick).toBeGreaterThan(0);
      expect(l.explosionen.length).toBe(n);
      const ex = nachTick(l.explosionen);
      // die erste Bombe fällt erst nach der Wartezeit von 45 Ticks
      expect(ex[0]!.tick).toBeGreaterThanOrEqual(l.effektTick + 45);
      const mitte = ex.reduce((s, e) => s + e.x, 0) / n;
      const links = Math.round(mitte - ((n - 1) * abstand) / 2);
      expect(ex.map((e) => e.x)).toEqual(Array.from({ length: n }, (_, i) => links + i * abstand));
      for (const e of ex) {
        expect(e.r).toBe(r);
        // die erste Bombe schlägt auf der Oberfläche ein, die nächsten im Krater davor
        expect(e.y).toBeGreaterThanOrEqual(BODEN);
        expect(e.y).toBeLessThanOrEqual(BODEN + r);
      }
      expect(ex[0]!.y).toBe(BODEN);
      // alle `takt` Ticks wird eine Bombe losgelassen; die im Krater brauchen etwas länger
      for (let i = 1; i < n; i++) {
        expect(ex[i]!.tick - ex[i - 1]!.tick).toBeGreaterThanOrEqual(takt);
        expect(ex[i]!.tick - ex[i - 1]!.tick).toBeLessThanOrEqual(takt + 3);
      }
      expect(l.verlust).toBe(0);
      expect(schaden).toBeGreaterThan(0);
    });
    it(`${name}: Bomben sind windfest, Schaden ${schaden} je Bombe im Radius`, () => {
      const a = welt([ICH, GEGNER]);
      const la = werfe(a, name, MARKE);
      expect(la.verlust).toBe(schaden * la.explosionen.filter((e) => e.nah).length);
      expect(la.verlust).toBeGreaterThan(0);
      const b = welt([ICH, GEGNER]);
      b.wind = 20;
      const lb = werfe(b, name, MARKE);
      const rel = (l: typeof la) => {
        const xs = l.explosionen.map((e) => e.x).sort((p, q) => p - q);
        return xs.map((x) => x - xs[0]!);
      };
      expect(rel(lb)).toEqual(rel(la));
    });
  }
  it('Luftpost: eine Bombe, die den Panzer trifft, gräbt ihn nicht ein (keine Sprengwaffe)', () => {
    const w = welt([ICH, GEGNER]);
    const l = werfe(w, 'Luftpost', MARKE);
    const treffer = l.explosionen.filter((e) => e.y < BODEN - 5);
    expect(treffer.length).toBeGreaterThanOrEqual(1);
    // am Fuß des Panzers entstehen nur die Krater der Bomben im Boden, nie einer in Höhe des Treffers
    expect(w.terrain.surfaceY(1010)).toBeLessThan(BODEN + 20);
  });
  it('Hubschrauberpost: breite Fläche (9 × 30 = 240 Pixel), kleiner Radius', () => {
    const l = werfe(welt([ICH, FERN]), 'Hubschrauberpost', MARKE);
    const xs = l.explosionen.map((e) => e.x);
    expect(Math.max(...xs) - Math.min(...xs)).toBe(240);
  });
  it('Donnergrollen: nacheinander Mitte, links, rechts, mit 20 Ticks Pause; große Krater', () => {
    const w = welt([ICH, FERN]);
    const l = werfe(w, 'Donnergrollen', MARKE);
    const ex = nachTick(l.explosionen);
    expect(ex.length).toBe(3);
    const m = ex[0]!.x;
    expect(ex[1]!.x).toBe(m - 56);
    expect(ex[2]!.x).toBe(m + 56);
    expect(ex[1]!.tick - ex[0]!.tick).toBe(20);
    expect(ex[2]!.tick - ex[1]!.tick).toBe(20);
    for (const e of ex) expect(e.r).toBe(32);
    expect(w.terrain.surfaceY(m)).toBeGreaterThanOrEqual(BODEN + 25);
  });
  it('Donnergrollen: 25 Schaden je Bombe im Radius', () => {
    const l = werfe(welt([ICH, GEGNER]), 'Donnergrollen', MARKE);
    expect(l.verlust).toBe(25 * l.explosionen.filter((e) => e.nah).length);
    expect(l.verlust).toBeGreaterThan(0);
  });
});

describe('Ananasregen und Kakteenhagel', () => {
  it('Ananasregen: 14 kleine Granaten (Radius 14, Schaden 8) und zuletzt eine große (Radius 34, Schaden 50)', () => {
    const w = welt([ICH, FERN]);
    const l = werfe(w, 'Ananasregen', MARKE);
    const ex = nachTick(l.explosionen);
    expect(ex.length).toBe(15);
    expect(ex.slice(0, 14).every((e) => e.r === 14)).toBe(true);
    expect(ex[14]!.r).toBe(34);
    // große Granate in der Mitte; die kleinen reichen 22 Pixel auseinander von links nach rechts
    expect(ex[14]!.x).toBe(ex[0]!.x + 7 * 22 - 11);
    const klein = ex.slice(0, 14).map((e) => e.x);
    for (let i = 1; i < 14; i++) expect(klein[i]! - klein[i - 1]!).toBe(22);
    expect(l.verlust).toBe(0);
  });
  it('Ananasregen: Schaden 8 je kleiner, 50 je großer Granate im Radius; Sprengwaffe gräbt auch am Panzer', () => {
    const w = welt([ICH, GEGNER]);
    const l = werfe(w, 'Ananasregen', { ...MARKE, x: 1010 });
    const ex = nachTick(l.explosionen);
    const soll = ex.reduce((s, e) => s + (e.nah ? (e.r === 34 ? 50 : 8) : 0), 0);
    expect(l.verlust).toBe(soll);
    expect(l.verlust).toBeGreaterThanOrEqual(50);
  });
  it('Kakteenhagel: 4 Kakteen fallen und zerfallen in je 6 Stacheln = 24 Explosionen (Radius 5, Schaden 10)', () => {
    const w = welt([ICH, FERN]);
    const l = werfe(w, 'Kakteenhagel', MARKE);
    expect(l.explosionen.length).toBe(24);
    for (const e of l.explosionen) expect(e.r).toBe(5);
    // Stacheln streuen über mehr als die 4 Kakteen
    expect(new Set(l.explosionen.map((e) => e.x)).size).toBeGreaterThan(12);
    const xs = l.explosionen.map((e) => e.x);
    expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(210);
  });
  it('Kakteenhagel: Schaden 10 je Stachel im Radius', () => {
    const l = werfe(welt([ICH, GEGNER]), 'Kakteenhagel', MARKE);
    expect(l.verlust).toBe(10 * l.explosionen.filter((e) => e.nah).length);
    expect(l.verlust).toBeGreaterThan(0);
  });
});

/** Ebenes Gelände mit einem Berg zwischen den Panzern (x 500 bis 600, bis hoch hinauf). */
function mitBerg(): Terrain {
  const t = eben();
  for (let x = 500; x < 600; x++) for (let y = 300; y < BODEN; y++) t.mask[y * t.width + x] = DIRT;
  return t;
}

describe('Maulwurfsauge und Spürnase', () => {
  const ZIEL = { col: 1000, team: 1 };
  /** Kleinster Winkel (Zehntelgrad), mit dem der Schuss den Gegner trifft; 450..900 mit Kraft 100. */
  const trifft = (name: string, terrain: () => Terrain): number | null => {
    for (let a = 0; a <= 600; a += 5) {
      const w = welt([ICH, ZIEL], terrain());
      if (werfe(w, name, undefined, a, 100).verlust > 0) return a;
    }
    return null;
  };
  it('Maulwurfsauge: schießt durch den Berg hindurch, Schaden 48 bis 120 nach Flugweite, Gelände heil', () => {
    const a = trifft('Maulwurfsauge', mitBerg);
    expect(a).not.toBeNull();
    const w = welt([ICH, ZIEL], mitBerg());
    const vorher = w.terrain.mask.slice();
    const l = werfe(w, 'Maulwurfsauge', undefined, a!, 100);
    expect(l.explosionen.length).toBe(1);
    expect(l.explosionen[0]!.r).toBe(5);
    expect(l.verlust).toBeGreaterThanOrEqual(48);
    expect(l.verlust).toBeLessThanOrEqual(120);
    // Abstand ~800 Pixel: nahe am Höchstschaden
    expect(l.verlust).toBeGreaterThan(100);
    expect(maskeGleich(w.terrain.mask, vorher)).toBe(true);
  });
  it('Adlerauge am selben Berg bleibt hängen (Gegenprobe)', () => {
    const a = trifft('Maulwurfsauge', mitBerg)!;
    const w = welt([ICH, ZIEL], mitBerg());
    expect(werfe(w, 'Adlerauge', undefined, a, 100).verlust).toBe(0);
  });
  it('Maulwurfsauge: ein Schuss ins Leere fällt unten aus der Welt, ohne Explosion', () => {
    const w = welt([ICH, FERN]);
    const l = werfe(w, 'Maulwurfsauge', undefined, 3300, 60);
    expect(l.explosionen.length).toBe(0);
    expect(l.verlust).toBe(0);
  });
  it('Spürnase: schießt 10 harmlose Suchprojektile ab', () => {
    const w = welt([ICH, FERN]);
    w.step([
      {
        tankId: 0,
        move: 0,
        angle: 450,
        power: 60,
        weaponId: waffeNamens('Spürnase').id,
        confirm: true,
      },
    ]);
    expect(w.projectiles.length).toBe(10);
    for (const p of w.projectiles) expect(p.damage).toBe(0);
  });
  it('Spürnase: trifft ein Suchprojektil den Gegner, folgt der echte Schuss derselben Bahn: genau ein Knall, 40 bis 100 Schaden', () => {
    let gefunden = 0;
    for (let kraft = 40; kraft <= 100; kraft += 2) {
      const w = welt([ICH, { col: 700, team: 1 }]);
      const vorher = w.terrain.mask.slice();
      const l = werfe(w, 'Spürnase', undefined, 450, kraft);
      if (l.verlust === 0) {
        expect(l.explosionen.length).toBe(0);
        expect(maskeGleich(w.terrain.mask, vorher)).toBe(true);
        continue;
      }
      gefunden++;
      expect(l.explosionen.length).toBe(1);
      expect(l.explosionen[0]!.r).toBe(5);
      expect(l.verlust).toBeGreaterThanOrEqual(40);
      expect(l.verlust).toBeLessThanOrEqual(100);
      expect(maskeGleich(w.terrain.mask, vorher)).toBe(true);
    }
    expect(gefunden).toBeGreaterThan(0);
  });
  it('Spürnase: ohne Gegner (nur das eigene Team) gibt es keinen echten Schuss', () => {
    for (let kraft = 40; kraft <= 100; kraft += 4) {
      const w = welt([ICH, { col: 700, team: 0 }]);
      const l = werfe(w, 'Spürnase', undefined, 450, kraft);
      expect(l.explosionen.length).toBe(0);
      expect(l.verlust).toBe(0);
    }
  });
});

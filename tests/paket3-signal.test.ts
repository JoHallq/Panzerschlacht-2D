import { describe, expect, it } from 'vitest';
import { DIRT, type Terrain } from '../src/sim/terrain';
import { waffeNamens } from '../src/sim/weapons';
import { neueObjekte } from '../src/sim/objekte';
import { fire, stepProjectile } from '../src/sim/projectile';
import { BODEN, FERN, GEGNER, ICH, eben, maskeGleich, welt, werfe } from './paket3-hilfe';

const MARKE = { x: 1010, y: BODEN - 30 };
const nachTick = <T extends { tick: number }>(a: T[]): T[] =>
  [...a].sort((p, q) => p.tick - q.tick);

describe('Luftpost (Leuchtsignal von oben)', () => {
  const BOMBEN: [string, number, number, number, number, number][] = [
    // Name, Bomben, Abstand, Radius, Schaden, Takt
    ['Luftpost', 3, 16, 33, 20, 4],
    ['Hubschrauberpost', 9, 30, 20, 20, 3],
    ['Bombenpost', 3, 22, 33, 30, 4],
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
      // die nächsten Bomben berühren schon den Rand des Kraters davor (Kreis mit bis zu 8 px)
      const quer = [...ex].sort((a, b) => a.x - b.x);
      for (let i = 1; i < n; i++)
        expect(Math.abs(quer[i]!.x - quer[i - 1]!.x - abstand)).toBeLessThanOrEqual(8);
      for (const e of ex) {
        expect(e.r).toBe(r);
        // die erste Bombe schlägt auf der Oberfläche ein, die nächsten im Krater davor
        expect(e.y).toBeGreaterThanOrEqual(BODEN);
        expect(e.y).toBeLessThanOrEqual(BODEN + 2 * r);
      }
      expect(ex[0]!.y).toBe(BODEN);
      // alle `takt` Ticks wird eine Bombe losgelassen; die im Krater brauchen etwas länger
      const dauer = ex[n - 1]!.tick - ex[0]!.tick;
      expect(dauer).toBeGreaterThanOrEqual((n - 1) * takt);
      expect(dauer).toBeLessThanOrEqual((n - 1) * takt + 12);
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
  it('Hubschrauberpost: eine Bombe, die den Panzer trifft, gräbt ihn nicht ein (keine Sprengwaffe)', () => {
    const w = welt([ICH, GEGNER]);
    const l = werfe(w, 'Hubschrauberpost', { ...MARKE, x: 1010 });
    const treffer = l.explosionen.filter((e) => e.y < BODEN - 5);
    expect(treffer.length).toBeGreaterThanOrEqual(1);
    // am Fuß des Panzers entstehen nur die Krater der Bomben im Boden, nie einer in Höhe des Treffers
    expect(w.terrain.surfaceY(1010)).toBeLessThan(BODEN + 20);
  });
  it('Hubschrauberpost: breite Fläche (8 × 30 = 240 Pixel), kleiner Radius', () => {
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
    expect(ex[1]!.x).toBeGreaterThan(m - 86);
    expect(ex[2]!.x).toBeLessThan(m + 86);
    expect(ex[1]!.x).toBeLessThan(m - 64);
    expect(ex[2]!.x).toBeGreaterThan(m + 64);
    // etwas mehr als 20 Ticks, wenn sie in den Krater davor fallen
    for (const i of [1, 2]) {
      expect(ex[i]!.tick - ex[i - 1]!.tick).toBeGreaterThanOrEqual(18);
      expect(ex[i]!.tick - ex[i - 1]!.tick).toBeLessThanOrEqual(30);
    }
    for (const e of ex) expect(e.r).toBe(92);
    expect(w.terrain.surfaceY(m)).toBeGreaterThanOrEqual(BODEN + 70);
  });
  it('Donnergrollen: 25 Schaden je Bombe im Radius', () => {
    const l = werfe(welt([ICH, GEGNER]), 'Donnergrollen', MARKE);
    expect(l.verlust).toBe(25 * l.explosionen.filter((e) => e.nah).length);
    expect(l.verlust).toBeGreaterThan(0);
  });
});

describe('Markierung der Leuchtsignale', () => {
  const NAMEN = ['Luftpost', 'Ananasregen', 'Kakteenhagel', 'Untergrundbewegung'];

  it.each(NAMEN)('%s: hüpft am Boden noch zweimal klein weiter', (name) => {
    const w = welt([ICH, FERN]);
    const [p] = fire({ ...w.tanks[0]!, angle: 600, power: 55 }, waffeNamens(name));
    Object.assign(p!, { x: 700 * 4096, y: (BODEN - 60) * 4096, vx: 5 * 4096, vy: 3 * 4096 });
    const marke = [{ x: 700, vy: p!.vy }];
    while (stepProjectile(p!, w.terrain, w.tanks, 0).kind === 'fly')
      marke.push({ x: p!.x / 4096, vy: p!.vy });
    const wechsel = marke.filter((m, i) => i > 0 && m.vy < 0 && marke[i - 1]!.vy >= 0);
    expect(wechsel.length).toBe(2);
    // vom ersten Aufprall bis zur Ruhe ein kurzes Stück weiter, nicht quer über die Karte
    const weiter = marke[marke.length - 1]!.x - wechsel[0]!.x;
    expect(weiter).toBeGreaterThan(5);
    expect(weiter).toBeLessThan(120);
  });

  it.each(NAMEN)('%s: durch ein x2-Feld geflogen, sind alle Projektile des Angriffs x2', (name) => {
    const w = welt([ICH, GEGNER]);
    w.objekte = neueObjekte();
    w.objekte.felder.push({ id: 1, faktor: 2, x: MARKE.x, y: MARKE.y, r: 10 });
    w.step([
      { tankId: 0, move: 0, angle: 600, power: 55, weaponId: waffeNamens(name).id, confirm: true },
    ]);
    Object.assign(w.projectiles[0]!, { x: MARKE.x * 4096, y: (MARKE.y - 15) * 4096, vx: 0, vy: 0 });
    w.projectiles[0]!.leftOwner = true;
    let angriff = 0;
    for (let i = 0; i < 3000 && !w.isQuiet(); i++) {
      w.step();
      // das Feld verschwindet: danach kann der Faktor nur noch von der Markierung kommen
      if (w.effekte.length > 0) w.objekte.felder = [];
      if (w.objekte.felder.length > 0) continue;
      for (const p of w.projectiles) {
        expect(p.boost).toBe(2);
        angriff++;
      }
    }
    expect(angriff).toBeGreaterThan(0);
  });
});

describe('Ananasregen und Kakteenhagel', () => {
  it('Ananasregen: 14 kleine Granaten (Radius 20, Schaden 8, Boden bleibt heil) und zuletzt eine große (Radius 79, Schaden 50)', () => {
    const w = welt([ICH, FERN]);
    const l = werfe(w, 'Ananasregen', MARKE);
    const ex = nachTick(l.explosionen);
    expect(ex.length).toBe(15);
    expect(ex.slice(0, 14).every((e) => e.r === 20)).toBe(true);
    expect(ex[14]!.r).toBe(79);
    // nur die große gräbt: alle kleinen landen auf der Oberfläche
    expect(ex.slice(0, 14).every((e) => e.y === BODEN)).toBe(true);
    expect(w.terrain.surfaceY(ex[14]!.x)).toBeGreaterThan(BODEN + 50);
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
    const soll = ex.reduce((s, e) => s + (e.nah ? (e.r === 79 ? 50 : 8) : 0), 0);
    expect(l.verlust).toBe(soll);
    expect(l.verlust).toBeGreaterThanOrEqual(50);
  });
  it('Kakteenhagel: 4 Kakteen fallen und zerfallen in je 6 Stacheln = 24 Explosionen (Radius 20, Schaden 10)', () => {
    const w = welt([ICH, FERN]);
    const l = werfe(w, 'Kakteenhagel', MARKE);
    expect(l.explosionen.length).toBe(24);
    for (const e of l.explosionen) expect(e.r).toBe(20);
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
  it('Spürnase: schießt 10 harmlose Suchprojektile ab, 5 Winkel und 5 Kräfte', () => {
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
    const tempo = w.projectiles.map((p) => Math.round(Math.hypot(p.vx, p.vy) / 100));
    const winkel = w.projectiles.map((p) => Math.round((Math.atan2(-p.vy, p.vx) * 180) / Math.PI));
    expect(winkel).toEqual([41, 43, 45, 47, 49, 45, 45, 45, 45, 45]);
    expect(new Set(tempo.slice(5)).size).toBe(5);
    expect(Math.max(...tempo.slice(0, 5)) - Math.min(...tempo.slice(0, 5))).toBeLessThanOrEqual(1);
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

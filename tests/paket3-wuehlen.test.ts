import { describe, expect, it } from 'vitest';
import { BODEN, FERN, GEGNER, ICH, eben, maskeGleich, welt, werfe } from './paket3-hilfe';

/** Schräg in den Boden: 4 px/Tick nach rechts, 6 px/Tick nach unten, 60 Pixel über dem Boden. */
const SCHRAEG = { x: 800, y: BODEN - 60, vx: 4, vy: 6 };

describe('Wühlmaus (Flug durch den Boden)', () => {
  it('Wühlmaus: taucht ein, fliegt unterirdisch weiter und explodiert, wo sie wieder herauskommt', () => {
    const w = welt([ICH, FERN]);
    const l = werfe(w, 'Wühlmaus', SCHRAEG);
    expect(l.explosionen.length).toBe(1);
    const e = l.explosionen[0]!;
    // unter der Oberfläche gewesen
    expect(l.tiefstes).toBeGreaterThan(BODEN + 20);
    // weiter vorn wieder aufgetaucht, an der Oberfläche
    expect(e.x).toBeGreaterThan(800 + 15 * 4 + 40);
    expect(e.y).toBeGreaterThanOrEqual(BODEN - 3);
    expect(e.y).toBeLessThanOrEqual(BODEN);
    expect(e.r).toBe(20);
  });
  it('Wühlmaus: unter der Erde kehrt sich die Schwerkraft um, das Tempo nach unten wird zu einem nach oben', () => {
    const l = werfe(welt([ICH, FERN]), 'Wühlmaus', SCHRAEG);
    const unten = l.spur.filter((s) => s.y > BODEN + 2);
    expect(unten.length).toBeGreaterThan(10);
    // erst fällt es noch, dann steigt es; in der Luft steigt vy, im Boden sinkt es
    expect(unten[0]!.vy).toBeGreaterThan(0);
    expect(unten[unten.length - 1]!.vy).toBeLessThan(0);
    for (let i = 1; i < unten.length; i++) expect(unten[i]!.vy).toBeLessThan(unten[i - 1]!.vy);
  });
  it('Wühlmaus: im Boden windfest, in der Luft nicht', () => {
    const a = welt([ICH, FERN]);
    a.wind = 20;
    const l = werfe(a, 'Wühlmaus', SCHRAEG);
    const unten = l.spur.filter((s) => s.y > BODEN + 2);
    for (const s of unten) expect(s.vx).toBe(unten[0]!.vx);
    // in der Luft hat der Wind das Tempo schon verändert
    expect(unten[0]!.vx).toBeGreaterThan(4 * 4096);
  });
  it('Wühlmaus: Schaden 30 im Radius 20 am Auftauchpunkt; kein Treffer weiter weg', () => {
    // aus 30 Pixeln senkrecht neben den Panzer: taucht am Fuß auf
    const nah = werfe(welt([ICH, GEGNER]), 'Wühlmaus', { x: 1000, y: BODEN - 30 });
    expect(nah.verlust).toBe(30);
    const fern = werfe(welt([ICH, GEGNER]), 'Wühlmaus', { x: 950, y: BODEN - 30 });
    expect(fern.verlust).toBe(0);
  });
  it('Wühlmaus: Treffer in der Luft explodiert wie jedes Geschoss, ohne Krater am Panzer', () => {
    const w = welt([ICH, GEGNER]);
    const vorher = w.terrain.mask.slice();
    const l = werfe(w, 'Wühlmaus', { x: 1010, y: BODEN - 60 });
    expect(l.verlust).toBe(30);
    expect(maskeGleich(w.terrain.mask, vorher)).toBe(true);
  });
  it('Torpedoschwarm: 9 Wühlmäuse im Fächer, jede taucht auf und explodiert (11 Schaden, Radius 12)', () => {
    const w = welt([ICH, FERN]);
    const l = werfe(w, 'Torpedoschwarm', { ...SCHRAEG, fan: 0.4 });
    expect(l.explosionen.length).toBe(9);
    expect(l.tiefstes).toBeGreaterThan(BODEN + 10);
    for (const e of l.explosionen) {
      expect(e.r).toBe(12);
      expect(e.y).toBeLessThanOrEqual(BODEN);
    }
    expect(new Set(l.explosionen.map((e) => e.x)).size).toBeGreaterThan(5);
  });
  it('Torpedoschwarm: echter Schuss vom Panzer, 9 Explosionen an der Oberfläche', () => {
    const l = werfe(welt([ICH, FERN]), 'Torpedoschwarm');
    expect(l.explosionen.length).toBe(9);
  });
  it('Riesenwühler: 60 Schaden, Radius 34, trifft weiter weg als die Wühlmaus', () => {
    const l = werfe(welt([ICH, GEGNER]), 'Riesenwühler', { x: 970, y: BODEN - 30 });
    expect(l.explosionen.length).toBe(1);
    expect(l.explosionen[0]!.r).toBe(34);
    expect(l.verlust).toBe(60);
    // der Wühlmaus am selben Punkt reicht es nicht
    expect(werfe(welt([ICH, GEGNER]), 'Wühlmaus', { x: 970, y: BODEN - 30 }).verlust).toBe(0);
  });
});

describe('Untergrundbewegung (Leuchtsignal von unten)', () => {
  it('Markierung ohne Explosion, dann steigen 9 Wühlmäuse unter ihr auf', () => {
    const w = welt([ICH, FERN]);
    const l = werfe(w, 'Untergrundbewegung', { x: 1010, y: BODEN - 30 });
    // die Markierung landet; der Angriff beginnt nach 45 Ticks
    expect(l.effektTick).toBeGreaterThan(0);
    expect(l.explosionen.length).toBe(9);
    for (const e of l.explosionen) expect(e.tick).toBeGreaterThanOrEqual(l.effektTick + 45);
    const xs = l.explosionen.map((e) => e.x).sort((a, b) => a - b);
    expect(xs).toEqual([946, 962, 978, 994, 1010, 1026, 1042, 1058, 1074]);
    for (const e of l.explosionen) {
      expect(e.r).toBe(12);
      // aus dem Boden aufgetaucht: an der Oberfläche
      expect(e.y).toBeGreaterThanOrEqual(BODEN - 3);
      expect(e.y).toBeLessThanOrEqual(BODEN);
    }
    // eine Wühlmaus je Takt von 2 Ticks
    const ticks = l.explosionen.map((e) => e.tick).sort((a, b) => a - b);
    for (let i = 1; i < ticks.length; i++) expect(ticks[i]! - ticks[i - 1]!).toBe(2);
  });
  it('trifft den Panzer über der Markierung (11 je Wühlmaus im Radius), Wind ändert nichts', () => {
    const a = werfe(welt([ICH, GEGNER]), 'Untergrundbewegung', { x: 1010, y: BODEN - 30 });
    expect(a.verlust).toBe(11 * a.explosionen.filter((e) => e.nah).length);
    expect(a.verlust).toBeGreaterThanOrEqual(33);
    const w = welt([ICH, GEGNER]);
    w.wind = 20;
    const b = werfe(w, 'Untergrundbewegung', { x: 1010, y: BODEN - 30 });
    // der Wind trägt nur die Markierung ein Pixel weiter; das Muster der Wühlmäuse bleibt
    const rel = (l: typeof a) => {
      const xs = l.explosionen.map((e) => e.x).sort((p, q) => p - q);
      return xs.map((x) => x - xs[0]!);
    };
    expect(rel(b)).toEqual(rel(a));
    expect(b.verlust).toBe(a.verlust);
  });
  it('die Markierung selbst taucht nicht ab, sie bleibt an der Oberfläche liegen', () => {
    const l = werfe(welt([ICH, FERN]), 'Untergrundbewegung', { x: 1010, y: BODEN - 30 });
    // das erste Geschoss ist die Markierung: sie kommt nie tiefer als einen Pixel in den Boden
    expect(Math.max(...l.spur.slice(0, 28).map((s) => s.y))).toBeLessThanOrEqual(BODEN + 1);
  });
});

describe('Amboss und Bodenstoß (Anhalten über dem Gegner)', () => {
  const AUF = { x: 700, y: 500, vx: 4, vy: 0 };
  const zwei = () => welt([ICH, { col: 900, team: 1 }]);
  it('Amboss: bleibt senkrecht über dem Gegner stehen, wartet 30 Ticks und fällt dann auf ihn', () => {
    const w = zwei();
    const vorher = w.terrain.mask.slice();
    const l = werfe(w, 'Amboss', AUF);
    const col = Math.floor(w.tanks[1]!.x / 256);
    // steht still: gleiche Stelle über mindestens 30 Ticks
    const steht = l.spur.filter((s) => s.x === col && s.vx === 0 && s.vy === 0);
    expect(steht.length).toBeGreaterThanOrEqual(29);
    expect(steht[0]!.y).toBeLessThan(BODEN - 15);
    // fällt senkrecht und trifft: 25 Schaden, ein Knall, kein Krater (keine Sprengwaffe)
    expect(l.explosionen.length).toBe(1);
    expect(l.explosionen[0]!.x).toBe(col);
    expect(l.explosionen[0]!.r).toBe(22);
    expect(l.verlust).toBe(25);
    expect(maskeGleich(w.terrain.mask, vorher)).toBe(true);
  });
  it('Amboss: Wind ändert den Fall nicht', () => {
    const w = zwei();
    w.wind = 20;
    const l = werfe(w, 'Amboss', AUF);
    expect(l.explosionen[0]!.x).toBe(Math.floor(w.tanks[1]!.x / 256));
    expect(l.verlust).toBe(25);
  });
  it('Amboss: über dem eigenen Team hält er nicht an, sondern fliegt weiter', () => {
    const w = welt([ICH, { col: 900, team: 0 }]);
    const l = werfe(w, 'Amboss', AUF);
    expect(l.explosionen.length).toBe(1);
    expect(l.explosionen[0]!.x).toBeGreaterThan(950);
  });
  it('Bodenstoß: unterirdisch unter den Gegner, dort halten, dann von unten durchstoßen (35 Schaden)', () => {
    const w = zwei();
    const l = werfe(w, 'Bodenstoß', { x: 700, y: 600, vx: 4, vy: 4 });
    const col = Math.floor(w.tanks[1]!.x / 256);
    const steht = l.spur.filter((s) => s.x === col && s.vx === 0 && s.vy === 0);
    expect(steht.length).toBeGreaterThanOrEqual(19);
    expect(steht[0]!.y).toBeGreaterThan(BODEN + 5);
    expect(l.explosionen.length).toBe(1);
    expect(Math.abs(l.explosionen[0]!.x - col)).toBeLessThanOrEqual(1);
    expect(l.explosionen[0]!.y).toBeLessThanOrEqual(BODEN);
    expect(l.explosionen[0]!.r).toBe(26);
    expect(l.verlust).toBe(35);
  });
  it('Bodenstoß: ohne Gegner im Weg taucht er wie eine Wühlmaus irgendwo wieder auf', () => {
    const w = welt([ICH, { col: 900, team: 0 }]);
    const l = werfe(w, 'Bodenstoß', { x: 700, y: 600, vx: 4, vy: 4 });
    expect(l.explosionen.length).toBe(1);
    expect(l.explosionen[0]!.x).toBeGreaterThan(900 + 30);
    expect(l.verlust).toBe(0);
  });
  it('eben() hat sauberes Gelände (Gegenprobe für die Tests oben)', () => {
    expect(eben().surfaceY(900)).toBe(BODEN);
  });
});

import { afterEach, describe, expect, it, vi } from 'vitest';
import { TOUCH_KNOEPFE } from '../src/render/touch';
import { setzeTouch } from '../src/render/touchModus';
import { ZIEL_RADIUS, normWinkel, winkelText } from '../src/render/aim';
import type { App } from '../src/ui/app';
import { fahrGriff, feinGriff, relativGriff, tippGriff } from '../src/ui/griffe';
import { aenderung, FUELLUNG } from '../src/ui/tastatur';
import { touchKnoepfe } from '../src/ui/touch';
import {
  HALTE_PAUSE_MS,
  HALTE_TAKT_MS,
  halteSchritte,
  zielPunkt,
  zielVerschieben,
} from '../src/ui/touchLogik';
import { naechsterKnopf, Zeiger } from '../src/ui/zeiger';

/** So viel App, wie die Griffe brauchen: ein Panzer in der Mitte, der dran ist. */
function testApp() {
  const ziel = { winkel: 90, kraft: 50 };
  const spieler = {
    lokal: 0,
    zielenAktiv: false,
    gedrueckt: new Set<string>(),
    zielVon: () => ziel,
    ansicht: () => ({ x: 800, y: 600, neigung: 0, rohrWinkel: 0, seite: 'self', blick: 1 }),
  };
  const app = {
    hover: null as string | null,
    spieler,
    match: { phase: 'plan', world: { tank: () => ({ id: 0 }) } },
    dran: true,
    ichDran() {
      return this.dran;
    },
  };
  return { app, ziel, spieler, alsApp: app as unknown as App };
}

afterEach(() => setzeTouch(false));

describe('Gradschritte', () => {
  it('halbe Grad, ganze ohne Komma', () => {
    expect([37.1, 37.3, 37.74, 359.9, -0.5].map(normWinkel)).toEqual([37, 37.5, 37.5, 0, 359.5]);
    expect([37, 37.5].map(winkelText)).toEqual(['37°', '37,5°']);
  });
});

describe('Zeiger-Verwaltung', () => {
  it('führt je Finger einen eigenen Griff', () => {
    const z = new Zeiger();
    const a = { bewegt: vi.fn(), los: vi.fn(), abbruch: vi.fn() };
    const b = { bewegt: vi.fn(), los: vi.fn(), abbruch: vi.fn(), knopf: 'fahren:+' };
    z.nimm(1, a, 0);
    z.nimm(2, b, 0);
    z.bewege(1, { x: 3, y: 4 });
    expect(a.bewegt).toHaveBeenCalledWith({ x: 3, y: 4 });
    expect(b.bewegt).not.toHaveBeenCalled();
    z.hebe(1, { x: 5, y: 6 });
    z.hebe(1, { x: 5, y: 6 });
    expect(a.los).toHaveBeenCalledTimes(1);
    expect(z.haelt('fahren:+')).toBe(true);
  });

  it('bricht ab, ohne etwas auszulösen', () => {
    const z = new Zeiger();
    const a = { los: vi.fn(), abbruch: vi.fn() };
    const b = { los: vi.fn(), abbruch: vi.fn() };
    z.nimm(1, a, 0);
    z.nimm(2, b, 0);
    z.brichAlleAb();
    z.hebe(1, { x: 0, y: 0 });
    expect(a.abbruch).toHaveBeenCalledTimes(1);
    expect(b.abbruch).toHaveBeenCalledTimes(1);
    expect(a.los).not.toHaveBeenCalled();
  });
});

describe('nächster Knopf', () => {
  const knoepfe = [
    { id: 'a', feld: { x: 0, y: 0, b: 40, h: 40 } },
    { id: 'b', feld: { x: 60, y: 0, b: 40, h: 40 } },
  ];
  it('nimmt den direkten Treffer vor dem nächsten', () => {
    expect(naechsterKnopf(knoepfe, 39, 20, 50)?.id).toBe('a');
    expect(naechsterKnopf(knoepfe, 61, 20, 50)?.id).toBe('b');
  });
  it('nimmt sonst den nächsten im Umkreis', () => {
    expect(naechsterKnopf(knoepfe, 52, 20, 20)?.id).toBe('b');
    expect(naechsterKnopf(knoepfe, 47, 20, 20)?.id).toBe('a');
    expect(naechsterKnopf(knoepfe, 140, 20, 20)).toBeNull();
    expect(naechsterKnopf(knoepfe, 45, 20, 0)).toBeNull();
  });
});

describe('Zielen mit dem Finger', () => {
  const mitte = { x: 800, y: 500 };
  it('verschiebt den Zielpunkt um denselben Weg und bleibt im Kreis', () => {
    const p = zielPunkt(mitte, 90, 50, 200);
    expect(p.x).toBeCloseTo(800);
    expect(p.y).toBeCloseTo(400);
    const q = zielVerschieben(p, { x: 30, y: -10 }, mitte, 200);
    expect(q.x).toBeCloseTo(830);
    expect(q.y).toBeCloseTo(390);
    const r = zielVerschieben(p, { x: 0, y: -500 }, mitte, 200);
    expect(r.y).toBeCloseTo(300);
  });

  it('relatives Ziehen ändert nichts beim bloßen Tippen, sonst wie die Fingerbewegung', () => {
    const t = testApp();
    const g = relativGriff(t.alsApp, { x: 100, y: 100 }, 10);
    g.bewegt!({ x: 104, y: 103 });
    expect(t.ziel).toEqual({ winkel: 90, kraft: 50 });
    // der Zielpunkt liegt ZIEL_RADIUS/2 über dem Rohr: gleich weit nach rechts = 45°
    g.bewegt!({ x: 100 + ZIEL_RADIUS / 2, y: 100 });
    expect(t.ziel.winkel).toBeCloseTo(45, 0);
    expect(t.ziel.kraft).toBeGreaterThan(65);
    g.los!({ x: 0, y: 0 });
    expect(t.spieler.zielenAktiv).toBe(false);
  });

  it('nach der Pause verstellt ein liegender Finger nichts mehr', () => {
    const t = testApp();
    const g = relativGriff(t.alsApp, { x: 100, y: 100 }, 10);
    t.spieler.zielenAktiv = false;
    g.bewegt!({ x: 400, y: 100 });
    expect(t.ziel).toEqual({ winkel: 90, kraft: 50 });
  });
});

describe('Halten und Loslassen', () => {
  it('Fahren hält die Taste bis zum Loslassen oder Abbruch', () => {
    const t = testApp();
    const z = new Zeiger();
    const griff = () => fahrGriff(t.alsApp, 'fahren:+', 'd', () => z.haelt('fahren:+'));
    z.nimm(1, griff(), 0);
    z.nimm(2, griff(), 0);
    z.hebe(1, { x: 0, y: 0 });
    expect(t.spieler.gedrueckt.has('d')).toBe(true);
    z.brichAb(2);
    expect(t.spieler.gedrueckt.has('d')).toBe(false);
  });

  it('Fein-Knopf: Tippen ist ein Schritt, Halten läuft und wird schneller', () => {
    expect(halteSchritte(0)).toBe(1);
    expect(halteSchritte(HALTE_PAUSE_MS - 1)).toBe(1);
    expect(halteSchritte(HALTE_PAUSE_MS + 2 * HALTE_TAKT_MS)).toBe(4);
    const t = testApp();
    const g = feinGriff(t.alsApp, 'winkel:+');
    expect(t.ziel.winkel).toBe(90.5);
    g.takt!(HALTE_PAUSE_MS + 9 * HALTE_TAKT_MS);
    expect(t.ziel.winkel).toBe(96);
    const k = feinGriff(t.alsApp, 'kraft:-');
    expect(t.ziel.kraft).toBe(49);
    k.takt!(100000);
    expect(t.ziel.kraft).toBe(0);
  });

  it('Tippen löst beim Loslassen aus, nicht nach Wegziehen, Abbruch oder langem Druck', () => {
    const t = testApp();
    const tipp = vi.fn();
    const lang = vi.fn();
    const neu = () =>
      tippGriff(
        t.alsApp,
        { x: 0, y: 0 },
        { weg: 10, hover: 'x', tipp, lang: { ms: 500, tue: lang } },
      );
    const a = neu();
    expect(t.app.hover).toBe('x');
    a.los!({ x: 0, y: 0 });
    expect(tipp).toHaveBeenCalledTimes(1);
    expect(t.app.hover).toBeNull();
    const b = neu();
    b.bewegt!({ x: 30, y: 0 });
    b.takt!(600);
    b.los!({ x: 30, y: 0 });
    neu().abbruch!();
    expect(tipp).toHaveBeenCalledTimes(1);
    expect(lang).not.toHaveBeenCalled();
    const c = neu();
    c.takt!(600);
    c.takt!(700);
    c.los!({ x: 0, y: 0 });
    expect(lang).toHaveBeenCalledTimes(1);
    expect(tipp).toHaveBeenCalledTimes(1);
  });

  it('Wischen meldet je Schrittweite, einmalig nur einmal', () => {
    const t = testApp();
    const tue = vi.fn();
    const g = tippGriff(t.alsApp, { x: 0, y: 0 }, { weg: 10, wisch: { px: 40, tue } });
    g.bewegt!({ x: 2, y: -41 });
    g.bewegt!({ x: 2, y: -90 });
    expect(tue.mock.calls).toEqual([
      [0, -1],
      [0, -1],
    ]);
    const einmal = vi.fn();
    const h = tippGriff(
      t.alsApp,
      { x: 0, y: 0 },
      { weg: 10, wisch: { px: 40, einmal: true, tue: einmal } },
    );
    h.bewegt!({ x: -50, y: 0 });
    h.bewegt!({ x: -150, y: 0 });
    expect(einmal.mock.calls).toEqual([[-1, 0]]);
  });
});

describe('Zusatzknöpfe und Texteingabe', () => {
  it('gibt es nur im Touch-Modus, wenn man dran ist', () => {
    const t = testApp();
    expect(touchKnoepfe(t.alsApp)).toHaveLength(0);
    setzeTouch(true);
    expect(touchKnoepfe(t.alsApp)).toBe(TOUCH_KNOEPFE);
    t.app.dran = false;
    expect(touchKnoepfe(t.alsApp)).toHaveLength(0);
  });

  it('macht aus Feld-Änderungen Rücktasten und Text', () => {
    expect(aenderung(FUELLUNG, FUELLUNG + 'AB')).toEqual({ zurueck: 0, text: 'AB' });
    expect(aenderung(FUELLUNG, FUELLUNG.slice(1))).toEqual({ zurueck: 1, text: '' });
    // Autokorrektur ersetzt ein Wort
    expect(aenderung('__HSLLO', '__HALLO')).toEqual({ zurueck: 4, text: 'ALLO' });
  });
});

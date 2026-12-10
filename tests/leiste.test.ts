import { describe, expect, it } from 'vitest';
import { panelLayout, panelTreffer, type Feld } from '../src/render/panel';
import {
  SPALTEN,
  ZEILEN_MAX,
  imRaster,
  rasterLayout,
  rasterTreffer,
  scrollBegrenzen,
} from '../src/render/waffenRaster';
import { Match } from '../src/sim/turn';
import { gibWaffe, waffenListe } from '../src/sim/vorrat';
import { Spieler } from '../src/ui/spieler';

const panel = panelLayout(1600, 4);
const bereich = panel.waffenBereich;

function ueberlappt(a: Feld, b: Feld): boolean {
  return a.x < b.x + b.b && b.x < a.x + a.b && a.y < b.y + b.h && b.y < a.y + a.h;
}

describe('Waffen-Raster der Leiste', () => {
  it('bis 7 Waffen eine Reihe in Leistenhöhe, bis 14 zwei, mehr wächst nach oben bis 3 Reihen', () => {
    const hoehe = (n: number) => rasterLayout(bereich, n, 0).flaeche.h;
    expect(hoehe(5)).toBe(bereich.h);
    expect(hoehe(12)).toBeLessThanOrEqual(bereich.h);
    expect(hoehe(24)).toBeGreaterThan(bereich.h);
    expect(rasterLayout(bereich, 24, 0).sichtbar).toBe(ZEILEN_MAX);
    expect(rasterLayout(bereich, 87, 0).sichtbar).toBe(ZEILEN_MAX);
    // unten bündig mit der Leiste
    for (const n of [5, 12, 24]) {
      const f = rasterLayout(bereich, n, 0).flaeche;
      expect(f.y + f.h).toBe(bereich.y + bereich.h);
    }
  });

  it('Kacheln überlappen weder sich noch Items noch den Feuer-Knopf und liegen im Bereich', () => {
    for (const n of [1, 7, 12, 24, 87]) {
      const l = rasterLayout(bereich, n, 0);
      l.kacheln.forEach((k, i) => {
        expect(k.feld.x).toBeGreaterThanOrEqual(bereich.x);
        expect(k.feld.x + k.feld.b).toBeLessThanOrEqual(bereich.x + bereich.b);
        expect(k.feld.y + k.feld.h).toBeLessThanOrEqual(bereich.y + bereich.h);
        expect(ueberlappt(k.feld, panel.feuer)).toBe(false);
        for (const it of panel.items) expect(ueberlappt(k.feld, it)).toBe(false);
        for (const o of l.kacheln.slice(i + 1)) expect(ueberlappt(k.feld, o.feld)).toBe(false);
      });
    }
  });

  it('zeigt höchstens 3 Zeilen, blättert und begrenzt den Blätterstand', () => {
    const l0 = rasterLayout(bereich, 24, 0);
    expect(l0.kacheln).toHaveLength(Math.min(24, SPALTEN * ZEILEN_MAX));
    expect(l0.zeilen).toBe(4);
    const l1 = rasterLayout(bereich, 24, 1);
    expect(l1.kacheln[0]!.index).toBe(SPALTEN);
    expect(l1.kacheln.at(-1)!.index).toBe(23);
    expect(rasterLayout(bereich, 24, 99).ab).toBe(1);
    expect(scrollBegrenzen(-3, 24)).toBe(0);
    expect(scrollBegrenzen(5, 10)).toBe(0);
  });

  it('Tasten 1 bis 9 und 0 gehören den ersten zehn sichtbaren Kacheln', () => {
    const l = rasterLayout(bereich, 24, 1);
    expect(l.kacheln.slice(0, 10).map((k) => k.taste)).toEqual([
      '1',
      '2',
      '3',
      '4',
      '5',
      '6',
      '7',
      '8',
      '9',
      '0',
    ]);
    expect(l.kacheln[10]!.taste).toBe('');
  });

  it('Treffer: Klick in die Kachel liefert den Platz in der ganzen Liste', () => {
    const l = rasterLayout(bereich, 24, 1);
    for (const k of l.kacheln) {
      const mx = k.feld.x + k.feld.b / 2;
      const my = k.feld.y + k.feld.h / 2;
      expect(rasterTreffer(l, mx, my)).toBe(k.index);
      expect(panelTreffer(panel, l, mx, my)).toEqual({ art: 'waffe', index: k.index });
      expect(imRaster(l, mx, my)).toBe(true);
    }
    expect(rasterTreffer(l, 5, 5)).toBe(-1);
    expect(imRaster(l, 5, 5)).toBe(false);
  });

  it('Items und Feuer-Knopf werden getroffen', () => {
    const l = rasterLayout(bereich, 12, 0);
    const i = panel.items[2]!;
    expect(panelTreffer(panel, l, i.x + 5, i.y + 5)).toEqual({ art: 'item', index: 2 });
    expect(panelTreffer(panel, l, panel.feuer.x + 5, panel.feuer.y + 5)).toEqual({ art: 'feuer' });
    expect(panelTreffer(panel, l, 5, 5)).toBeNull();
  });
});

describe('Waffenwahl im Spiel', () => {
  const welt = () => {
    const m = Match.create(
      4,
      [
        { team: 0, col: 200 },
        { team: 1, col: 1400 },
      ],
      { waffen: 'eigen' },
    );
    return { m, sp: new Spieler(m, () => 'leicht'), t: m.world.tanks[0]! };
  };

  it('eine verbrauchte Waffe wird durch die nächste im Vorrat ersetzt', () => {
    const { sp, t } = welt();
    t.waffen = [];
    gibWaffe(t, 4);
    gibWaffe(t, 9);
    sp.waffeWaehlen(0, 4);
    expect(sp.waffeSichern(t)).toBe(4);
    t.waffen.shift();
    expect(sp.waffeSichern(t)).toBe(9);
    t.waffen.shift();
    expect(sp.waffeSichern(t)).toBe(9);
  });

  it('Q/E wählen die vorige und nächste Waffe reihum und blättern mit', () => {
    const { sp, t } = welt();
    t.waffen = [];
    for (let id = 0; id < 24; id++) gibWaffe(t, id);
    sp.waffeWaehlen(0, 0);
    sp.waffeVerschieben(t, -1);
    expect(sp.waffeVon(0)).toBe(23);
    expect(sp.waffenScroll).toBe(1);
    sp.waffeVerschieben(t, 1);
    expect(sp.waffeVon(0)).toBe(0);
    expect(sp.waffenScroll).toBe(0);
    expect(waffenListe(t)).toHaveLength(24);
  });

  it('der Spieler schickt die gültige Waffe an die Simulation', () => {
    const { m, sp, t } = welt();
    t.waffen = [];
    gibWaffe(t, 6);
    m.active = [0];
    m.current = 0;
    const e = sp.eingaben(m).find((x) => x.tankId === 0);
    expect(e?.weaponId).toBe(6);
  });

  it('Items kommen einzeln nacheinander in die Eingabe, der Sprung erst mit Ziel', () => {
    const { m, sp } = welt();
    m.active = [0];
    m.current = 0;
    sp.itemWaehlen(3);
    sp.itemWaehlen(0);
    expect(sp.eingaben(m).find((x) => x.tankId === 0)?.item).toBe(3);
    expect(sp.eingaben(m).find((x) => x.tankId === 0)?.item).toBe(0);
    expect(sp.eingaben(m).find((x) => x.tankId === 0)?.item).toBeUndefined();
    sp.itemWaehlen(1);
    expect(sp.sprungBereit).toBe(true);
    expect(sp.eingaben(m).find((x) => x.tankId === 0)?.item).toBeUndefined();
    sp.sprungZu(500, 300);
    expect(sp.sprungBereit).toBe(false);
    expect(sp.eingaben(m).find((x) => x.tankId === 0)).toMatchObject({
      item: 1,
      itemX: 500,
      itemY: 300,
    });
  });
});

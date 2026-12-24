import { describe, expect, it } from 'vitest';
import { imAufgeklappten, panelLayout, panelTreffer, type Feld } from '../src/render/panel';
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
import { waffenFamilien } from '../src/profil/forschung';
import { stufeImVorrat } from '../src/ui/leiste';
import { Spieler } from '../src/ui/spieler';

const panel = panelLayout(1600, 4);
const bereich = panel.waffenBereich;

function ueberlappt(a: Feld, b: Feld): boolean {
  return a.x < b.x + b.b && b.x < a.x + a.b && a.y < b.y + b.h && b.y < a.y + a.h;
}

describe('Waffen-Raster der Leiste', () => {
  it('bis 7 Waffen eine Reihe, mehr wächst nach oben bis 3 Reihen', () => {
    const hoehe = (n: number) => rasterLayout(bereich, n, 0).flaeche.h;
    expect(hoehe(5)).toBe(bereich.h);
    expect(hoehe(12)).toBeGreaterThan(bereich.h);
    expect(hoehe(24)).toBeGreaterThan(hoehe(12));
    expect(rasterLayout(bereich, 24, 0).sichtbar).toBe(ZEILEN_MAX);
    expect(rasterLayout(bereich, 87, 0).sichtbar).toBe(ZEILEN_MAX);
    // unten bündig mit der Leiste
    for (const n of [5, 12, 24]) {
      const f = rasterLayout(bereich, n, 0).flaeche;
      expect(f.y + f.h).toBe(bereich.y + bereich.h);
    }
  });

  it('Kacheln überlappen weder sich noch die Leiste und liegen im Bereich über ihr', () => {
    for (const n of [1, 7, 12, 24, 87]) {
      const l = rasterLayout(bereich, n, 0);
      l.kacheln.forEach((k, i) => {
        expect(k.feld.x).toBeGreaterThanOrEqual(bereich.x);
        expect(k.feld.x + k.feld.b).toBeLessThanOrEqual(bereich.x + bereich.b);
        expect(k.feld.y + k.feld.h).toBeLessThanOrEqual(bereich.y + bereich.h);
        for (const knopf of [panel.feuer, panel.waffenKnopf, panel.itemsKnopf, panel.leben]) {
          expect(ueberlappt(k.feld, knopf)).toBe(false);
        }
        expect(k.feld.y + k.feld.h).toBeLessThan(panel.waffenKnopf.y);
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
      expect(panelTreffer(panel, l, 'waffen', mx, my)).toEqual({ art: 'waffe', index: k.index });
      // zugeklappt trifft man keine Kachel
      expect(panelTreffer(panel, l, null, mx, my)).toBeNull();
      expect(panelTreffer(panel, l, 'items', mx, my)?.art).not.toBe('waffe');
      expect(imRaster(l, mx, my)).toBe(true);
    }
    expect(rasterTreffer(l, 5, 5)).toBe(-1);
    expect(imRaster(l, 5, 5)).toBe(false);
  });

  it('Items (aufgeklappt), WAFFEN, ITEMS und Feuer-Knopf werden getroffen', () => {
    const l = rasterLayout(bereich, 12, 0);
    const i = panel.items[2]!;
    expect(panelTreffer(panel, l, 'items', i.x + 5, i.y + 5)).toEqual({ art: 'item', index: 2 });
    expect(panelTreffer(panel, l, null, i.x + 5, i.y + 5)).toBeNull();
    const mitte = (f: Feld): [number, number] => [f.x + f.b / 2, f.y + f.h / 2];
    expect(panelTreffer(panel, l, null, ...mitte(panel.feuer))).toEqual({ art: 'feuer' });
    expect(panelTreffer(panel, l, null, ...mitte(panel.waffenKnopf))).toEqual({
      art: 'waffenKnopf',
    });
    expect(panelTreffer(panel, l, 'waffen', ...mitte(panel.itemsKnopf))).toEqual({
      art: 'itemsKnopf',
    });
    expect(panelTreffer(panel, l, 'waffen', 5, 5)).toBeNull();
  });

  it('Leiste: Fächer von links nach rechts, nichts überlappt, alles im Bild', () => {
    const l = panel;
    const reihe = [l.leben, l.itemsKnopf, l.waffenKnopf, l.feuer];
    const alle = [...reihe, l.ruestung, l.xp, l.bild, l.name, ...l.stufen];
    reihe.slice(1).forEach((f, i) => expect(f.x).toBeGreaterThan(reihe[i]!.x + reihe[i]!.b));
    for (const f of alle) {
      expect(f.x + f.b).toBeLessThanOrEqual(1600);
      expect(f.y).toBeGreaterThanOrEqual(l.leiste.y);
      expect(f.y + f.h).toBeLessThanOrEqual(900);
    }
    alle.forEach((a, i) => alle.slice(i + 1).forEach((b) => expect(ueberlappt(a, b)).toBe(false)));
  });

  it('Stufen-Reiter und das Bild der Waffe werden getroffen', () => {
    const l = rasterLayout(bereich, 12, 0);
    panel.stufen.forEach((f, index) =>
      expect(panelTreffer(panel, l, null, f.x + 20, f.y + 10)).toEqual({ art: 'stufe', index }),
    );
    const b = panel.bild;
    expect(panelTreffer(panel, l, null, b.x + 9, b.y + 9)).toEqual({ art: 'waffenKnopf' });
  });

  it('ein Klick neben das Aufgeklappte zählt als draußen', () => {
    const l = rasterLayout(bereich, 30, 0);
    const k = l.kacheln[0]!.feld;
    expect(imAufgeklappten(panel, l, 'waffen', k.x + 2, k.y + 2)).toBe(true);
    expect(imAufgeklappten(panel, l, 'waffen', 800, 200)).toBe(false);
    expect(imAufgeklappten(panel, l, null, k.x + 2, k.y + 2)).toBe(false);
    const i = panel.items[0]!;
    expect(imAufgeklappten(panel, l, 'items', i.x + 2, i.y + 2)).toBe(true);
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

  it('Stufen: nur was im Vorrat liegt, lässt sich wählen', () => {
    const { t } = welt();
    const f = waffenFamilien().find((x) => x.ids.length === 4)!;
    t.waffen = [];
    gibWaffe(t, f.ids[0]!);
    gibWaffe(t, f.ids[2]!);
    expect([0, 1, 2, 3].map((i) => stufeImVorrat(t, f.ids[0]!, i))).toEqual([
      f.ids[0],
      undefined,
      f.ids[2],
      undefined,
    ]);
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

import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Ereignis } from '../src/app/ereignisse';
import { AUFNAHME_KLAENGE, Aufnahmen, klangAus, vermesse } from '../src/audio/aufnahmen';
import { REZEPTE, SCHUSS_FAMILIEN, SCHUSS_WAFFEN, schussKlang } from '../src/audio/klaenge';
import { Klang, fassungFuer } from '../src/audio/klang';
import {
  LAUTSTAERKE_SCHLUESSEL,
  STANDARD,
  ladeLautstaerke,
  speichereLautstaerke,
  verstaerkung,
  verstellt,
} from '../src/audio/lautstaerke';
import { GRENZE, grenzKurve } from '../src/audio/mischpult';
import { notenFuerTakt, taktDauer } from '../src/audio/noten';
import { MAX_STIMMEN, PRO_BILD, RESERVE, Stimmen } from '../src/audio/stimmen';
import { rauKurve } from '../src/audio/synth';
import { klaengeFuer, type Hoerer, type Wunsch } from '../src/audio/wuensche';
import { reiterKnoepfe } from '../src/render/reiter';
import { pauseKnoepfe, pauseLayout } from '../src/render/menu';
import { TON_Y_EINSTELLUNGEN, TON_Y_PAUSE, tonKnoepfe } from '../src/render/ton';
import { WEAPONS } from '../src/sim/weapons';
import type { App } from '../src/ui/app';

function speicher(inhalt: Record<string, string> = {}): void {
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => inhalt[k] ?? null,
    setItem: (k: string, v: string) => {
      inhalt[k] = v;
    },
  });
}

afterEach(() => vi.unstubAllGlobals());

describe('Lautstärke', () => {
  it('Standard ohne Speicher und bei kaputtem Eintrag', () => {
    expect(ladeLautstaerke()).toEqual(STANDARD);
    speicher({ [LAUTSTAERKE_SCHLUESSEL]: 'kein json' });
    expect(ladeLautstaerke()).toEqual(STANDARD);
  });

  it('wird gemerkt und beim Laden begrenzt', () => {
    speicher();
    speichereLautstaerke({ ton: 30, musik: 0, stumm: true });
    expect(ladeLautstaerke()).toEqual({ ton: 30, musik: 0, stumm: true });
    speicher({ [LAUTSTAERKE_SCHLUESSEL]: '{"ton":500,"musik":-3,"stumm":"ja"}' });
    expect(ladeLautstaerke()).toEqual({ ton: 100, musik: 0, stumm: false });
  });

  it('Regler bleiben zwischen 0 und 100 und heben das Stummschalten auf', () => {
    let l = { ton: 95, musik: 5, stumm: true };
    l = verstellt(l, 'ton', 1);
    expect(l).toEqual({ ton: 100, musik: 5, stumm: false });
    expect(verstellt(l, 'musik', -1).musik).toBe(0);
    expect(verstaerkung({ ...l, stumm: true }, 'ton')).toBe(0);
    expect(verstaerkung(l, 'ton')).toBe(1);
  });
});

describe('Klang-Tabelle', () => {
  it('jede Waffe hat einen Abschuss-Klang, ohne Tippfehler in den Namen', () => {
    for (const w of WEAPONS) {
      expect(SCHUSS_FAMILIEN[w.familie], w.familie).toBeDefined();
      expect(REZEPTE[schussKlang(w).klang], w.name).toBeDefined();
    }
    const familien = new Set(WEAPONS.map((w) => w.familie));
    const namen = new Set(WEAPONS.map((w) => w.name));
    for (const f of Object.keys(SCHUSS_FAMILIEN)) expect(familien.has(f), f).toBe(true);
    for (const n of Object.keys(SCHUSS_WAFFEN)) expect(namen.has(n), n).toBe(true);
  });

  it('jedes Rezept hat gültige Werte', () => {
    for (const [name, r] of Object.entries(REZEPTE)) {
      for (const s of r) {
        expect(s.dauer, name).toBeGreaterThan(0);
        expect(s.laut, name).toBeGreaterThan(0);
        expect(s.laut, name).toBeLessThanOrEqual(1);
      }
    }
  });
});

const ICH: Hoerer = { id: 0, team: 0, xVon: () => 1600 };

describe('Ereignisse zu Klängen', () => {
  it('Zug nur für den eigenen Panzer, Sieg und Niederlage nach Team', () => {
    expect(klaengeFuer([{ art: 'zug', aktiv: [1] }], ICH)).toEqual([]);
    expect(klaengeFuer([{ art: 'zug', aktiv: [0, 1] }], ICH)[0]?.klang).toBe('zug');
    const ende = (winner: number) => klaengeFuer([{ art: 'ende', winner }], ICH)[0]?.klang;
    expect([ende(0), ende(1), ende(-1)]).toEqual(['sieg', 'niederlage', 'unentschieden']);
  });

  it('Stereo nach x und große Explosionen tiefer und lauter', () => {
    const [klein, gross] = klaengeFuer(
      [
        { art: 'explosion', x: 0, y: 0, r: 18 },
        { art: 'explosion', x: 1600, y: 0, r: 60 },
      ],
      ICH,
    );
    expect(klein!.pan).toBeLessThan(0);
    expect(gross!.pan).toBeGreaterThan(0);
    expect(gross!.hoehe).toBeLessThan(klein!.hoehe);
    expect(gross!.laut).toBeGreaterThan(klein!.laut);
  });
});

describe('Schuss', () => {
  it('unter jedem Schuss liegt der dunkle Schlag', () => {
    const w = klaengeFuer([{ art: 'schuss', weapon: 0, x: 100 } as unknown as Ereignis], ICH);
    expect(w.map((k) => k.klang)).toEqual([schussKlang(WEAPONS[0]!).klang, 'abschuss']);
  });

  it('die Verzerrung bleibt zwischen -1 und 1 und lässt die Mitte still', () => {
    const k = rauKurve(5);
    expect(k[256]).toBe(0);
    expect(Math.max(...k)).toBeCloseTo(1);
    expect(Math.min(...k)).toBeCloseTo(-1);
  });
});

describe('Begrenzung der Stimmen', () => {
  const salve: Ereignis[] = Array.from({ length: 48 }, (_, i) => ({
    art: 'explosion',
    x: i * 30,
    y: 0,
    r: 30,
  }));

  it('gleiche Klänge im selben Bild nur wenige Male', () => {
    expect(new Stimmen().waehle(klaengeFuer(salve, ICH), 0)).toHaveLength(PRO_BILD);
  });

  it('nie mehr als die Höchstzahl, Wichtiges kommt trotzdem', () => {
    const s = new Stimmen();
    for (let i = 0; i < 100; i++) s.waehle(klaengeFuer(salve, ICH), i * 0.05);
    expect(s.aktiv(5)).toBeLessThanOrEqual(MAX_STIMMEN + RESERVE);
    const voll = new Stimmen();
    const viele = (klang: Wunsch['klang']): Wunsch[] =>
      Array.from({ length: 3 }, () => ({ klang, rang: 5, laut: 1, hoehe: 1, streck: 1, pan: 0 }));
    for (const k of Object.keys(REZEPTE) as Wunsch['klang'][]) voll.waehle(viele(k), 0);
    expect(voll.aktiv(0)).toBe(MAX_STIMMEN);
    expect(voll.waehle(klaengeFuer([{ art: 'ende', winner: 0 }], ICH), 0)).toHaveLength(1);
  });

  it('die weiche Grenze lässt keinen Ausschlag über 1', () => {
    const k = grenzKurve();
    for (const y of k) expect(Math.abs(y)).toBeLessThanOrEqual(GRENZE);
    expect(k[(k.length - 1) / 2]).toBe(0);
  });
});

describe('Ohne AudioContext', () => {
  const app = {
    bildschirm: 'match',
    neuesImMatch: [{ art: 'explosion', x: 1, y: 1, r: 9 }],
  } as unknown as App;

  it('passiert nichts und es gibt keinen Fehler', () => {
    for (const erzeuge of [
      undefined,
      () => null,
      () => {
        throw new Error('gesperrt');
      },
    ]) {
      const k = new Klang(erzeuge);
      k.wecken();
      k.takt(app);
      k.klick();
      k.sichtbar(false);
      k.stummUmschalten();
      expect(k.lautstaerke.stumm).toBe(true);
    }
  });

  it('Musik-Fassung je Bildschirm', () => {
    expect(fassungFuer('match')).toBe('match');
    expect(fassungFuer('pause')).toBe('match');
    expect(fassungFuer('home')).toBe('menue');
    expect(fassungFuer('ergebnis')).toBe('menue');
  });
});

describe('Musik-Planer', () => {
  it('liefert je Takt Noten mit gültigen Werten', () => {
    for (const f of ['menue', 'match'] as const) {
      expect(taktDauer(f)).toBeGreaterThan(1);
      for (let takt = 0; takt < 16; takt++) {
        const noten = notenFuerTakt(f, takt);
        expect(noten.length).toBeGreaterThan(10);
        for (const n of noten) {
          expect(n.zeit).toBeGreaterThanOrEqual(0);
          expect(n.zeit).toBeLessThan(4);
          expect(n.dauer).toBeGreaterThan(0);
          const schlagzeug = ['kick', 'snare', 'hut'].includes(n.instrument);
          if (schlagzeug) expect(n.hz).toBe(0);
          else {
            expect(n.hz).toBeGreaterThan(30);
            expect(n.hz).toBeLessThan(3000);
          }
        }
      }
    }
  });

  it('die Match-Fassung treibt mehr', () => {
    expect(taktDauer('match')).toBeLessThan(taktDauer('menue'));
    expect(notenFuerTakt('match', 0).length).toBeGreaterThan(notenFuerTakt('menue', 0).length);
  });
});

describe('Regler im Bild', () => {
  it('im Bild und ohne Überlappung mit Reitern und Pause', () => {
    for (const [rest, y] of [
      [reiterKnoepfe(), TON_Y_EINSTELLUNGEN],
      [pauseKnoepfe(pauseLayout()), TON_Y_PAUSE],
    ] as const) {
      const alle = [...rest, ...tonKnoepfe(y)];
      for (const a of alle) {
        expect(a.feld.y + a.feld.h).toBeLessThanOrEqual(900);
        for (const b of alle) {
          if (a === b) continue;
          const ueber =
            a.feld.x < b.feld.x + b.feld.b &&
            b.feld.x < a.feld.x + a.feld.b &&
            a.feld.y < b.feld.y + b.feld.h &&
            b.feld.y < a.feld.y + a.feld.h;
          expect(ueber, `${a.id}/${b.id}`).toBe(false);
        }
      }
    }
  });
});

describe('Aufnahmen', () => {
  it('jede Datei gehört zu einem Klang aus der Tabelle', () => {
    expect(AUFNAHME_KLAENGE.length).toBeGreaterThan(5);
    for (const k of AUFNAHME_KLAENGE) expect(REZEPTE[k], k).toBeDefined();
    expect(klangAus('./aufnahmen/explosion-2.ogg')).toBe('explosion');
  });

  it('überspringt Stille am Anfang und misst die Spitze', () => {
    const daten = new Float32Array(1000);
    daten[500] = -0.5;
    const m = vermesse(daten, 1000);
    expect(m.spitze).toBe(0.5);
    expect(m.start).toBeCloseTo(0.497);
  });

  it('lässt sich eine Datei nicht laden, bleibt es beim erzeugten Klang', async () => {
    const a = new Aufnahmen();
    await a.lade({} as BaseAudioContext, { './aufnahmen/explosion-1.ogg': 'data:,kaputt' });
    expect(a.hole('explosion')).toBeUndefined();
  });
});

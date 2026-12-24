import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  PROFIL_MAX,
  PROFIL_MIN,
  PROFIL_PUNKTE,
  hoeheBei,
  profilAusText,
  profilText,
} from '../src/sim/mapProfil';
import {
  MAPS,
  mapAusCode,
  mapCode,
  mapVon,
  profilDerMap,
  sichereStartspalten,
} from '../src/sim/maps';
import { aufstellung, startColumns } from '../src/sim/setup';
import { TANK_HALF_W } from '../src/sim/tank';
import { ROCK_H, STANDARD_MAP, Terrain, WORLD_H, WORLD_W } from '../src/sim/terrain';
import { Match } from '../src/sim/turn';
import { Creator } from '../src/ui/creator';
import { Editor } from '../src/ui/editor';
import { EBENE_Y, ebene, glaette, maleLinie, maleStrecke } from '../src/ui/editorMalen';
import { PLAETZE, SCHLUESSEL, ladePlaetze } from '../src/ui/editorSpeicher';
import { MAP_CODE_MAX, bereinigen, problem, standardEinstellungen } from '../src/ui/einstellungen';
import { Rng } from '../src/sim/rng';

const profilAus = (f: (i: number) => number): number[] =>
  Array.from({ length: PROFIL_PUNKTE }, (_, i) => f(i));
const zufall = (seed: number): number[] => {
  const rng = new Rng(seed);
  return profilAus(() => rng.int(PROFIL_MIN, PROFIL_MAX));
};
const eigene = (profil: number[], seed = 7) => ({ params: { ...STANDARD_MAP, profil }, seed });

/** Zacken, Wände, Extreme: damit müssen Code und Startplätze klarkommen. */
const WILD: [string, number[]][] = [
  ['eben', ebene()],
  ['ganz hoch', profilAus(() => PROFIL_MIN)],
  ['ganz tief', profilAus(() => PROFIL_MAX)],
  ['Zacken', profilAus((i) => (i % 2 ? PROFIL_MIN : PROFIL_MAX))],
  ['Wand in der Mitte', profilAus((i) => (i < 50 ? PROFIL_MAX : PROFIL_MIN))],
  ['Wand am rechten Rand', profilAus((i) => (i < 90 ? PROFIL_MIN : PROFIL_MAX))],
  ['nur rechts eben', profilAus((i) => (i < 85 ? (i % 2 ? 300 : 700) : 500))],
  ['nur links eben', profilAus((i) => (i > 15 ? (i % 2 ? 300 : 700) : 500))],
  ['Gruben', profilAus((i) => (i % 10 < 3 ? 800 : 300))],
  ['steile Schräge', profilAus((i) => PROFIL_MIN + i * 6)],
  ['Zufall 1', zufall(1)],
  ['Zufall 2', zufall(2)],
];

describe('Höhenprofil', () => {
  it('Gelände folgt dem Profil, dazwischen linear mit ganzen Zahlen, unten Fels', () => {
    const p = zufall(3);
    const t = Terrain.generate(1, WORLD_W, WORLD_H, { ...STANDARD_MAP, profil: p });
    for (let x = 0; x < WORLD_W; x++) {
      expect(t.surfaceY(x)).toBe(Math.min(WORLD_H - ROCK_H, hoeheBei(p, x)));
    }
    expect(t.surfaceY(16)).toBe(Math.min(WORLD_H - ROCK_H, p[1]!));
    expect(t.surfaceY(8)).toBe(p[0]! + Math.floor((p[1]! - p[0]!) / 2));
    expect(t.get(0, WORLD_H - ROCK_H)).toBe(2);
  });

  it('Text hin und zurück, ebene Maps sind kurz, wilde höchstens doppelt so lang wie Punkte', () => {
    for (const [name, p] of WILD) {
      const s = profilText(p);
      expect(s, name).toMatch(/^[0-9A-Z]+$/);
      expect(s.length, name).toBeLessThanOrEqual(2 * PROFIL_PUNKTE);
      expect(profilAusText(s), name).toEqual(p);
    }
    expect(profilText(ebene()).length).toBeLessThan(10);
  });
});

describe('Map-Code eigener Maps', () => {
  it('hin und zurück, passt in die Einstellungen, ist keine vorgefertigte Map', () => {
    for (const [name, p] of WILD) {
      for (const seed of [1, 999999]) {
        const code = mapCode(eigene(p, seed));
        expect(code, name).toMatch(/^EIG-[0-9]+-[0-9A-Z]+-[0-9A-Z]{4}$/);
        expect(code.length, name).toBeLessThanOrEqual(MAP_CODE_MAX);
        expect(mapAusCode(` ${code.toLowerCase()} `), name).toEqual(eigene(p, seed));
        expect(bereinigen({ mapCode: code }).mapCode).toBe(code);
      }
    }
    expect(mapVon(eigene(ebene()).params)).toBeUndefined();
    expect(mapVon(MAPS[0]!.params)?.id).toBe(MAPS[0]!.id);
    expect(mapAusCode('SCH-50-60-100-35-48213')?.seed).toBe(48213);
  });

  it('abgeschnittene und vertippte Codes werden abgelehnt', () => {
    const code = mapCode(eigene(zufall(5), 123));
    for (let n = 0; n < code.length; n++) expect(mapAusCode(code.slice(0, n))).toBeNull();
    for (let i = 4; i < code.length; i += 7) {
      const anders = code[i] === 'A' ? 'B' : 'A';
      expect(mapAusCode(code.slice(0, i) + anders + code.slice(i + 1))).toBeNull();
    }
    expect(mapAusCode(`${code}0`)).toBeNull();
  });

  it('wirft bei keinem Müll', () => {
    const rng = new Rng(99);
    const zeichen = 'ABCEIGZ0123456789- ?ä';
    for (let n = 0; n < 3000; n++) {
      let s = n % 2 ? 'EIG-' : '';
      for (let i = rng.int(0, 60); i > 0; i--) s += zeichen[rng.int(0, zeichen.length - 1)];
      expect(() => mapAusCode(s)).not.toThrow();
    }
    for (const s of [undefined, null, 5, {}, 'EIG', 'EIG---', 'EIG-1--0000', 'X'.repeat(1e6)]) {
      expect(mapAusCode(s as string)).toBeNull();
    }
  });
});

describe('Startplätze auf wilden Profilen', () => {
  it('2 bis 8 Panzer: im Feld, eben, mit Abstand, in Reihenfolge', () => {
    for (const [name, profil] of WILD) {
      for (let n = 2; n <= 8; n++) {
        const t = Terrain.generate(1, WORLD_W, WORLD_H, { ...STANDARD_MAP, profil });
        const cols = sichereStartspalten(t, startColumns(n));
        for (let i = 0; i < n; i++) {
          const c = cols[i]!;
          const wo = `${name} n=${n} i=${i}`;
          expect(c, wo).toBeGreaterThan(TANK_HALF_W);
          expect(c, wo).toBeLessThan(WORLD_W - TANK_HALF_W);
          if (i > 0) expect(c - cols[i - 1]!, wo).toBeGreaterThanOrEqual(40);
          const h = t.surfaceY(c);
          expect(h, wo).toBeLessThanOrEqual(WORLD_H - ROCK_H);
          for (let d = -TANK_HALF_W; d <= TANK_HALF_W; d++) expect(t.surfaceY(c + d), wo).toBe(h);
        }
      }
    }
  });

  it('Match auf eigener Map: niemand fällt, gleicher Code gleiche Welt', () => {
    for (const [name, profil] of WILD) {
      const w = mapAusCode(mapCode(eigene(profil, 11)))!;
      const s = aufstellung([0, 1, 2, 3, 4, 5, 6, 7], 'gemischt', w.seed);
      const m = Match.create(w.seed, s, { map: w.params });
      expect(Match.create(w.seed, s, { map: w.params }).world.hash()).toBe(m.world.hash());
      for (let i = 0; i < 60; i++) m.world.step([]);
      for (const t of m.world.tanks) {
        expect(t.vy, name).toBe(0);
        expect(t.hp, name).toBe(200);
      }
    }
  });
});

describe('Werkzeuge', () => {
  it('FREI lückenlos, auch rückwärts und außerhalb der Grenzen', () => {
    const p = ebene();
    maleStrecke(p, { x: 800, y: 300 }, { x: 160, y: 300 });
    for (let i = 10; i <= 50; i++) expect(p[i]).toBe(300);
    expect(p[9]).toBe(EBENE_Y);
    maleStrecke(p, { x: -100, y: 0 }, { x: 2000, y: 0 });
    expect(p.every((h) => h === PROFIL_MIN)).toBe(true);
  });

  it('LINIE gerade, fast waagerecht wird waagerecht; GLÄTTEN nimmt Zacken', () => {
    const p = ebene();
    maleLinie(p, { x: 160, y: 400 }, { x: 320, y: 500 });
    expect(p.slice(10, 21)).toEqual([400, 410, 420, 430, 440, 450, 460, 470, 480, 490, 500]);
    maleLinie(p, { x: 160, y: 400 }, { x: 320, y: 404 });
    expect(p[20]).toBe(400);
    const z = profilAus((i) => (i % 2 ? 400 : 600));
    glaette(z, 800);
    expect(z[50]).toBe(500);
    expect(z[10]).toBe(600);
  });
});

/** Ein Speicher im Test statt localStorage. */
function speicher(start: Record<string, string> = {}): Map<string, string> {
  const m = new Map(Object.entries(start));
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => m.set(k, v),
  });
  return m;
}
afterEach(() => vi.unstubAllGlobals());

describe('Editor', () => {
  it('Ziehen malt, RÜCKGÄNGIG nimmt je Zug einen Schritt, oben wird nicht gemalt', () => {
    speicher();
    const e = new Editor();
    e.zeigerUnten({ x: 800, y: 100 });
    e.zeigerOben();
    expect(e.kannZurueck).toBe(false);
    e.zeigerUnten({ x: 160, y: 300 });
    e.zeigerBewegt({ x: 480, y: 300 });
    e.zeigerOben();
    expect(e.profil[20]).toBe(300);
    e.klick('werkzeug:linie');
    e.zeigerUnten({ x: 0, y: 700 });
    e.zeigerBewegt({ x: 1600, y: 250 });
    e.zeigerBewegt({ x: 320, y: 700 });
    e.zeigerOben();
    // die Vorschau der Linie hinterlässt nichts
    expect(e.profil[100]).toBe(EBENE_Y);
    e.rueckgaengig();
    expect(e.profil[20]).toBe(300);
    e.rueckgaengig();
    expect(e.profil).toEqual(ebene());
  });

  it('Plätze: leer speichert, voll lädt, überschreiben erst beim zweiten Klick', () => {
    const m = speicher();
    const e = new Editor();
    e.zeigerUnten({ x: 800, y: 300 });
    e.zeigerOben();
    const erster = e.code;
    e.klick('platz:2');
    expect(ladePlaetze()[2]).toBe(erster);
    e.klick('leeren');
    e.klick('ueberschreiben:2');
    expect(ladePlaetze()[2]).toBe(erster);
    e.klick('werkzeug:frei');
    e.klick('ueberschreiben:2');
    expect(ladePlaetze()[2]).toBe(erster);
    e.klick('platz:2');
    expect(e.code).toBe(erster);
    e.klick('leeren');
    e.klick('ueberschreiben:2');
    e.klick('ueberschreiben:2');
    expect(ladePlaetze()[2]).not.toBe(erster);
    expect(m.has(SCHLUESSEL)).toBe(true);
  });

  it('kaputter Speicher gilt als leer, ohne Speicher kein Fehler', () => {
    for (const roh of ['{', '5', '{"a":1}', '[1,null,"QUATSCH",{}]']) {
      speicher({ [SCHLUESSEL]: roh });
      expect(ladePlaetze()).toEqual(new Array(PLAETZE).fill(null));
    }
    vi.stubGlobal('localStorage', undefined);
    const e = new Editor();
    expect(() => e.klick('platz:0')).not.toThrow();
  });

  it('Vorlagen und Codes laden, ungültige lassen die Zeichnung in Ruhe', () => {
    speicher();
    const e = new Editor();
    e.klick('vorlage:+');
    expect(e.profil).toEqual(profilDerMap({ params: MAPS[0]!.params, seed: e.seed }));
    e.einfuegen('SCH-50-60-100-35-48213');
    expect(e.seed).toBe(48213);
    const code = e.code;
    e.einfuegen('quatsch');
    expect(e.code).toBe(code);
  });

  it('Creator: Knopf MAP-EDITOR, langer Code ersetzt den alten beim Einfügen', () => {
    speicher();
    const c = new Creator({ ...standardEinstellungen(), mapArt: 'code', mapCode: 'SCH-50' });
    expect(c.klick('editor')).toBe('editor');
    const code = mapCode(eigene(zufall(8)));
    c.einfuegen(code);
    expect(c.e.mapCode).toBe(code);
    expect(problem(c.e)).toBeNull();
    const e = new Editor();
    e.oeffnen(c.e);
    expect(e.code).toBe(code);
  });
});

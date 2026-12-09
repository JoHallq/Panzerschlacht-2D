import { describe, expect, it } from 'vitest';
import { creatorLayout } from '../src/render/creator';
import { knopfTreffer, type Knopf } from '../src/render/menu';
import type { Feld } from '../src/render/panel';
import { WIND_MAX } from '../src/sim/projectile';
import { Creator } from '../src/ui/creator';
import {
  RUNDEN,
  ZUGZEIT,
  bereinigen,
  problem,
  standardEinstellungen,
  type Einstellungen,
} from '../src/ui/einstellungen';

function ueberlappen(a: Feld, b: Feld): boolean {
  return a.x < b.x + b.b && b.x < a.x + a.b && a.y < b.y + b.h && b.y < a.y + a.h;
}

function pruefe(knoepfe: Knopf[]): void {
  for (const k of knoepfe) {
    expect(k.feld.x, k.id).toBeGreaterThanOrEqual(0);
    expect(k.feld.y, k.id).toBeGreaterThanOrEqual(0);
    expect(k.feld.x + k.feld.b, k.id).toBeLessThanOrEqual(1600);
    expect(k.feld.y + k.feld.h, k.id).toBeLessThanOrEqual(900);
    expect(knopfTreffer(knoepfe, k.feld.x + k.feld.b / 2, k.feld.y + k.feld.h / 2)?.id).toBe(k.id);
  }
  expect(new Set(knoepfe.map((k) => k.id)).size).toBe(knoepfe.length);
  for (let i = 0; i < knoepfe.length; i++) {
    for (let j = i + 1; j < knoepfe.length; j++) {
      expect(
        ueberlappen(knoepfe[i]!.feld, knoepfe[j]!.feld),
        `${knoepfe[i]!.id} / ${knoepfe[j]!.id}`,
      ).toBe(false);
    }
  }
}

function mit(modus: 'ffa' | 'teams', anzahlBots: number): Einstellungen {
  const e = standardEinstellungen();
  e.modus = modus;
  e.bots = Array.from({ length: anzahlBots }, (_, i) => ({ team: 1 + (i % 3), stufe: 'mittel' }));
  return e;
}

describe('Creator-Layout', () => {
  for (const modus of ['ffa', 'teams'] as const) {
    for (const n of [1, 3, 6, 7]) {
      it(`${modus} mit ${n} Bots: alles im Bild, ohne Überlappung`, () => {
        const l = creatorLayout(mit(modus, n));
        pruefe(l.knoepfe);
        expect(l.bots).toHaveLength(n);
        for (const z of l.zeilen) {
          expect(z.wertFeld.y + z.wertFeld.h).toBeLessThanOrEqual(900);
        }
      });
    }
  }

  it('+ BOT nur unter 7 Bots, ✕ nur bei mehr als einem', () => {
    const ids = (n: number): string[] => creatorLayout(mit('teams', n)).knoepfe.map((k) => k.id);
    expect(ids(7)).not.toContain('bot+');
    expect(ids(6)).toContain('bot+');
    expect(ids(1)).not.toContain('bot:0:weg');
    expect(ids(2)).toContain('bot:0:weg');
  });

  it('Team-Wähler und Startplätze nur im Modus Teams', () => {
    const ffa = creatorLayout(mit('ffa', 3));
    const teams = creatorLayout(mit('teams', 3));
    expect(ffa.knoepfe.some((k) => k.id.includes(':team:'))).toBe(false);
    expect(ffa.knoepfe.some((k) => k.id.startsWith('startplaetze'))).toBe(false);
    expect(teams.knoepfe.some((k) => k.id === 'bot:0:team:+')).toBe(true);
    expect(teams.knoepfe.some((k) => k.id === 'startplaetze:+')).toBe(true);
  });

  it('Hinweis und gesperrtes SPIELEN ohne Gegner-Team', () => {
    const e = mit('teams', 2);
    e.bots.forEach((b) => (b.team = 0));
    const l = creatorLayout(e);
    expect(l.hinweis).toBe('Mindestens ein Gegner-Team nötig');
    expect(l.spielenAktiv).toBe(false);
    expect(creatorLayout(mit('teams', 2)).hinweis).toBeNull();
  });
});

describe('Creator', () => {
  const neu = (): Creator => new Creator(standardEinstellungen());

  it('viele Klicks auf ‹ und › halten alle Werte in Grenzen', () => {
    for (const modus of ['ffa', 'teams'] as const) {
      const c = neu();
      c.e.modus = modus;
      for (const richtung of ['-', '+']) {
        for (let i = 0; i < 1500; i++) {
          for (const k of c.knoepfe()) {
            if (k.id.endsWith(`:${richtung}`)) c.klick(k.id);
          }
          if (i % 100 === 0) c.klick('map:wuerfeln');
        }
        const e = c.e;
        expect(e.zugzeit).toBeGreaterThanOrEqual(ZUGZEIT.min);
        expect(e.zugzeit).toBeLessThanOrEqual(ZUGZEIT.max);
        expect(e.zugzeit % ZUGZEIT.schritt).toBe(0);
        expect(e.runden).toBeGreaterThanOrEqual(RUNDEN.min);
        expect(e.runden).toBeLessThanOrEqual(RUNDEN.max);
        expect(e.leben).toBeGreaterThanOrEqual(1);
        expect(e.leben).toBeLessThanOrEqual(4);
        expect(e.windMax).toBeGreaterThanOrEqual(1);
        expect(e.windMax).toBeLessThanOrEqual(WIND_MAX);
        // bereinigen ändert nichts mehr: alles war schon gültig
        expect(bereinigen(JSON.parse(JSON.stringify(e)))).toEqual(e);
      }
    }
  });

  it('Rundenlimit und Wind laufen über „Aus“', () => {
    const c = neu();
    c.e.rundenLimit = false;
    c.klick('rundenlimit:+');
    expect(c.e.rundenLimit).toBe(true);
    expect(c.e.runden).toBe(RUNDEN.min);
    c.klick('rundenlimit:-');
    expect(c.e.rundenLimit).toBe(false);
    c.e.wind = true;
    c.e.windMax = 1;
    c.klick('wind:-');
    expect(c.e.wind).toBe(false);
  });

  it('Map: Zufällig, Seed ±1, Würfeln', () => {
    const c = neu();
    c.e.mapZufall = true;
    c.e.seed = 5;
    c.klick('map:+');
    expect(c.e.mapZufall).toBe(false);
    c.klick('map:+');
    expect(c.e.seed).toBe(6);
    c.klick('map:wuerfeln');
    expect(c.e.mapZufall).toBe(false);
    expect(c.e.seed).toBeGreaterThanOrEqual(1);
    expect(c.e.seed).toBeLessThanOrEqual(999999);
  });

  it('+ BOT höchstens bis 7, ✕ nicht unter 1', () => {
    const c = neu();
    for (let i = 0; i < 20; i++) c.klick('bot+');
    expect(c.e.bots).toHaveLength(7);
    for (let i = 0; i < 20; i++) c.klick('bot:0:weg');
    expect(c.e.bots).toHaveLength(1);
  });

  it('Bot-Team und -Stufe wechseln reihum', () => {
    const c = neu();
    c.e.bots = [{ team: 0, stufe: 'unmoeglich' }];
    c.klick('bot:0:stufe:+');
    expect(c.e.bots[0]!.stufe).toBe('leicht');
    c.klick('bot:0:team:-');
    expect(c.e.bots[0]!.team).toBe(3);
  });

  it('start nur ohne Problem; Enter und Escape', () => {
    const c = neu();
    expect(problem(c.e)).toBeNull();
    expect(c.klick('spielen')).toBe('start');
    expect(c.taste('Enter')).toBe('start');
    expect(c.taste('Escape')).toBe('zurueck');
    expect(c.klick('zurueck')).toBe('zurueck');
    expect(c.taste('x')).toBeNull();
    c.e.bots.forEach((b) => (b.team = 0));
    expect(problem(c.e)).not.toBeNull();
    expect(c.klick('spielen')).toBeNull();
    expect(c.taste('Enter')).toBeNull();
    // im Alle-gegen-alle ist wieder alles in Ordnung
    c.klick('modus:+');
    expect(c.e.modus).toBe('ffa');
    expect(c.taste('Enter')).toBe('start');
  });

  it('unbekannte ids bleiben ohne Wirkung', () => {
    const c = neu();
    const vorher = JSON.stringify(c.e);
    expect(c.klick('quatsch')).toBeNull();
    expect(c.klick('bot:9:weg')).toBeNull();
    expect(JSON.stringify(c.e)).toBe(vorher);
  });
});

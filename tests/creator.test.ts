import { describe, expect, it } from 'vitest';
import { creatorLayout } from '../src/render/creator';
import { knopfTreffer, type Knopf } from '../src/render/menu';
import type { Feld } from '../src/render/panel';
import { MAPS } from '../src/sim/maps';
import { WIND_MAX } from '../src/sim/projectile';
import { Creator } from '../src/ui/creator';
import {
  RUNDEN,
  ZUGZEIT,
  bereinigen,
  matchAus,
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

  it('alle Spielarten und Map-Arten: alles im Bild, ohne Überlappung', () => {
    for (const spielart of ['normal', 'punkte', 'juggernaut'] as const) {
      for (const mapArt of ['zufall', 'zufallMap', 'karte', 'seed', 'code'] as const) {
        const e = mit('teams', 7);
        Object.assign(e, {
          spielart,
          mapArt,
          mapCode: 'SCH-50-60-100-35-48213',
          letzterCode: 'FRE-60-100-100-0-12',
        });
        const l = creatorLayout(e);
        pruefe(l.knoepfe);
        expect(l.zeilen.map((z) => z.feld)).toContain('mapcode');
        for (const z of l.zeilen) expect(z.wertFeld.y + z.wertFeld.h).toBeLessThan(745);
      }
    }
  });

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

  it('viele Klicks auf ‹ und › halten alle Werte in Grenzen', { timeout: 30000 }, () => {
    for (const [modus, spielart] of [
      ['ffa', 'normal'],
      ['teams', 'normal'],
      ['teams', 'punkte'],
      ['ffa', 'juggernaut'],
    ] as const) {
      const c = neu();
      c.e.modus = modus;
      c.e.spielart = spielart;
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

  it('Map-Auswahl: durch Zufall, Zufall-Map, alle vorgefertigten, Seed und Code und zurück', () => {
    const c = neu();
    const gesehen: string[] = [];
    for (let i = 0; i < MAPS.length + 4; i++) {
      gesehen.push(c.e.mapArt === 'karte' ? `karte${c.e.mapIndex}` : c.e.mapArt);
      c.klick('map:+');
    }
    expect(gesehen.slice(0, 3)).toEqual(['zufall', 'zufallMap', 'karte0']);
    expect(gesehen.at(-2)).toBe('seed');
    expect(gesehen.at(-1)).toBe('code');
    expect(c.e.mapArt).toBe('zufall');
    c.klick('map:-');
    expect(c.e.mapArt).toBe('code');
    for (let i = 0; i < MAPS.length + 1; i++) c.klick('map:-');
    expect(c.e.mapArt).toBe('karte');
    expect(c.e.mapIndex).toBe(0);
  });

  it('Seed ±1 und Würfeln gibt es nur bei fester Map und Seed', () => {
    const c = neu();
    expect(c.knoepfe().some((k) => k.id === 'seed:+' || k.id === 'map:wuerfeln')).toBe(false);
    c.e.mapArt = 'karte';
    c.e.seed = 5;
    c.klick('seed:+');
    expect(c.e.seed).toBe(6);
    c.klick('map:wuerfeln');
    expect(c.e.seed).toBeGreaterThanOrEqual(1);
    expect(c.e.seed).toBeLessThanOrEqual(999999);
    c.e.seed = 1;
    c.klick('seed:-');
    expect(c.e.seed).toBe(1);
  });

  it('Map-Code tippen, einfügen und löschen; ungültig sperrt SPIELEN', () => {
    const c = neu();
    c.e.mapArt = 'code';
    expect(c.taste('Enter')).toBeNull();
    expect(c.klick('spielen')).toBeNull();
    expect(creatorLayout(c.e).hinweis).toBe('Map-Code ungültig');
    for (const z of 'sch-50-60-100-35-7') expect(c.taste(z)).toBe('text');
    expect(c.e.mapCode).toBe('SCH-50-60-100-35-7');
    expect(c.taste('Enter')).toBe('start');
    expect(c.taste('Backspace')).toBe('text');
    expect(c.e.mapCode).toBe('SCH-50-60-100-35-');
    expect(c.taste('Enter')).toBeNull();
    c.e.mapCode = '';
    expect(c.einfuegen(' xyz?\n-1 ')).toBe('text');
    expect(c.e.mapCode).toBe('XYZ-1');
    expect(c.taste('!')).toBeNull();
    // Tasten außerhalb der Map-Art „Code“ tippen nichts
    c.e.mapArt = 'zufall';
    expect(c.taste('a')).toBeNull();
    expect(c.einfuegen('ABC')).toBeNull();
    expect(c.e.mapCode).toBe('XYZ-1');
  });

  it('Spielart wechselt reihum; Juggernaut sperrt Modus, Zugsystem und Teams', () => {
    const c = neu();
    expect(c.e.spielart).toBe('normal');
    c.klick('spielart:+');
    expect(c.e.spielart).toBe('punkte');
    expect(c.knoepfe().some((k) => k.id === 'modus:+')).toBe(true);
    c.klick('spielart:+');
    expect(c.e.spielart).toBe('juggernaut');
    const ids = c.knoepfe().map((k) => k.id);
    expect(ids).not.toContain('modus:+');
    expect(ids).not.toContain('zugsystem:+');
    expect(ids.some((id) => id.includes(':team:'))).toBe(false);
    pruefe(c.knoepfe());
    c.klick('spielart:+');
    expect(c.e.spielart).toBe('training');
    pruefe(c.knoepfe());
    c.klick('spielart:+');
    expect(c.e.spielart).toBe('normal');
    c.klick('spielart:-');
    expect(c.e.spielart).toBe('training');
  });

  it('in Punkte-Modus und Juggernaut gibt es immer ein Rundenlimit, ohne „Aus“', () => {
    const c = neu();
    c.e.spielart = 'punkte';
    c.e.rundenLimit = false;
    c.e.runden = RUNDEN.min;
    c.klick('rundenlimit:-');
    expect(c.e.runden).toBe(RUNDEN.min);
    expect(c.e.rundenLimit).toBe(false);
    c.klick('rundenlimit:+');
    expect(c.e.runden).toBe(RUNDEN.min + 1);
    const z = creatorLayout(c.e).zeilen.find((x) => x.feld === 'rundenlimit')!;
    expect(z.wert).toBe(String(RUNDEN.min + 1));
    expect(matchAus(c.e, 3).roundLimit).toBe(RUNDEN.min + 1);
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

describe('Game Creator: Waffen und Items', () => {
  it('die Pfeile schalten durch die Pools und die Items an und aus', () => {
    const c = new Creator(standardEinstellungen());
    expect(c.e.waffen).toBe('eigen');
    c.klick('waffen:+');
    expect(c.e.waffen).toBe('ganz');
    c.klick('waffen:+');
    expect(c.e.waffen).toBe('alle');
    c.klick('waffen:+');
    expect(c.e.waffen).toBe('eigen');
    c.klick('waffen:-');
    expect(c.e.waffen).toBe('alle');
    c.klick('items:+');
    expect(c.e.items).toBe(false);
  });

  it('alle Zeilen passen über die Knöpfe unten und überlappen sich nicht', () => {
    const l = creatorLayout(standardEinstellungen());
    const unten = l.knoepfe.find((k) => k.id === 'spielen')!.feld;
    for (const z of l.zeilen) expect(z.y + z.h).toBeLessThan(unten.y);
    // je Spalte (links Einstellungen, rechts Karten-Objekte) untereinander ohne Überlappung
    for (const x of new Set(l.zeilen.map((z) => z.x))) {
      const spalte = l.zeilen.filter((z) => z.x === x);
      for (let i = 1; i < spalte.length; i++) {
        expect(spalte[i]!.y).toBeGreaterThanOrEqual(spalte[i - 1]!.y + spalte[i - 1]!.h);
      }
    }
    pruefe(l.knoepfe);
  });
});

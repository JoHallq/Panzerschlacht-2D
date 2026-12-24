import { describe, expect, it } from 'vitest';
import { BOT_LEVELS } from '../src/bot/bot';
import { TEXTE } from '../src/i18n/de';
import { panelLayout } from '../src/render/panel';
import {
  PAUSE_KNOPF,
  ergebnisKnoepfe,
  ergebnisLayout,
  knopfTreffer,
  pauseKnoepfe,
  pauseLayout,
  type Knopf,
} from '../src/render/menu';
import { MENUE_PUNKTE, homeLayout } from '../src/render/home';
import { SEITEN, reiterKnoepfe } from '../src/render/reiter';
import { singleplayerKnoepfe, singleplayerLayout } from '../src/render/singleplayer';
import { App } from '../src/ui/app';
import { bildschirmKnoepfe, knopfGeklickt, tasteImMenue } from '../src/ui/eingabeBildschirme';
import { zuSeite } from '../src/ui/menueWege';
import type { Feld } from '../src/render/panel';

const HOME = homeLayout();

function ueberlappen(a: Feld, b: Feld): boolean {
  return a.x < b.x + b.b && b.x < a.x + a.b && a.y < b.y + b.h && b.y < a.y + a.h;
}

function pruefe(knoepfe: Knopf[]): void {
  for (const k of knoepfe) {
    expect(k.feld.x, k.id).toBeGreaterThanOrEqual(0);
    expect(k.feld.y, k.id).toBeGreaterThanOrEqual(0);
    expect(k.feld.x + k.feld.b, k.id).toBeLessThanOrEqual(1600);
    expect(k.feld.y + k.feld.h, k.id).toBeLessThanOrEqual(900);
    // die Mitte jedes Knopfs trifft genau diesen Knopf
    const mitte = knopfTreffer(knoepfe, k.feld.x + k.feld.b / 2, k.feld.y + k.feld.h / 2);
    expect(mitte?.id).toBe(k.id);
  }
  for (let i = 0; i < knoepfe.length; i++) {
    for (let j = i + 1; j < knoepfe.length; j++) {
      expect(
        ueberlappen(knoepfe[i]!.feld, knoepfe[j]!.feld),
        `${knoepfe[i]!.id}/${knoepfe[j]!.id}`,
      ).toBe(false);
    }
  }
  expect(new Set(knoepfe.map((k) => k.id)).size).toBe(knoepfe.length);
}

describe('Menü-Knöpfe', () => {
  it('Startmenü: acht Punkte in fester Reihenfolge, unten rechts', () => {
    expect(HOME.map((k) => k.id)).toEqual([
      'multiplayer',
      'singleplayer',
      'karriere',
      'profil',
      'garage',
      'techtree',
      'forschung',
      'einstellungen',
    ]);
    pruefe(HOME);
    for (const k of HOME) expect(k.feld.x).toBeGreaterThan(800);
    expect(HOME[0]!.feld.y).toBeGreaterThan(300);
  });

  it('Reiter: Start und alle Punkte außer Multiplayer und Singleplayer', () => {
    expect([...SEITEN]).toEqual(MENUE_PUNKTE.slice(2));
    expect(reiterKnoepfe().map((k) => k.id)).toEqual([
      'tab:home',
      ...SEITEN.map((s) => `tab:${s}`),
    ]);
    pruefe(reiterKnoepfe());
  });

  it('keine Seite legt eigene Knöpfe unter die Reiterleiste', () => {
    const app = new App();
    for (const s of SEITEN) {
      zuSeite(app, s);
      expect(app.bildschirm).toBe(s);
      pruefe(bildschirmKnoepfe(app).filter((k) => !k.id.startsWith('m:')));
    }
    knopfGeklickt(app, 'tab:garage');
    expect(app.bildschirm).toBe('garage');
    knopfGeklickt(app, 'tab:home');
    expect(app.bildschirm).toBe('home');
  });

  it('Tasten: Pfeile wählen im Startmenü, Tab blättert die Reiter, Esc geht zurück', () => {
    const app = new App();
    const taste = (key: string, shiftKey = false): void => {
      const e = { key, shiftKey, repeat: false, ctrlKey: false, metaKey: false, altKey: false };
      tasteImMenue(app, e as KeyboardEvent, key);
    };
    taste('ArrowUp');
    expect(app.startWahl).toBe('einstellungen');
    taste('Enter');
    expect(app.bildschirm).toBe('einstellungen');
    taste('Tab');
    expect(app.bildschirm).toBe('karriere');
    taste('Tab', true);
    taste('Tab', true);
    expect(app.bildschirm).toBe('forschung');
    taste('Escape');
    expect(app.bildschirm).toBe('home');
  });

  it('Singleplayer: im Bild und ohne Überlappung', () => {
    const l = singleplayerLayout(
      BOT_LEVELS,
      BOT_LEVELS.map((s) => TEXTE.botStufen[s]),
    );
    pruefe(singleplayerKnoepfe(l));
  });

  it('Pause und Ergebnis: im Bild und ohne Überlappung', () => {
    pruefe(pauseKnoepfe(pauseLayout()));
    pruefe(ergebnisKnoepfe(ergebnisLayout()));
  });

  it('daneben trifft nichts', () => {
    expect(knopfTreffer(HOME, 5, 5)).toBeNull();
  });

  it('der Pause-Knopf liegt oben rechts und nicht auf der Leiste unten', () => {
    pruefe([PAUSE_KNOPF]);
    expect(PAUSE_KNOPF.feld.x).toBeGreaterThan(1400);
    const panel = panelLayout(1600, TEXTE.items.length);
    for (const f of [panel.feuer, panel.waffenBereich, ...panel.items]) {
      expect(ueberlappen(PAUSE_KNOPF.feld, f)).toBe(false);
    }
  });
});

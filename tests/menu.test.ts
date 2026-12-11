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
import { homeKnoepfe, homeLayout } from '../src/render/home';
import type { Feld } from '../src/render/panel';

const HOME = homeLayout(
  BOT_LEVELS,
  BOT_LEVELS.map((l) => TEXTE.botStufen[l]),
);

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
  it('Home: Spielen, Eigenes Match und eine Taste je Bot-Stufe, im Bild und ohne Überlappung', () => {
    const k = homeKnoepfe(HOME);
    expect(k.map((x) => x.id)).toEqual([
      'profil',
      'garage',
      'techtree',
      'forschung',
      'spielen',
      'karriere',
      'eigenes',
      'online',
      ...BOT_LEVELS.map((l) => `stufe:${l}`),
    ]);
    pruefe(k);
  });

  it('Pause und Ergebnis: im Bild und ohne Überlappung', () => {
    pruefe(pauseKnoepfe(pauseLayout()));
    pruefe(ergebnisKnoepfe(ergebnisLayout()));
  });

  it('daneben trifft nichts', () => {
    expect(knopfTreffer(homeKnoepfe(HOME), 5, 5)).toBeNull();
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

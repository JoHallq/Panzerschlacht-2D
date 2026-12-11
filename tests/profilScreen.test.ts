import { beforeEach, describe, expect, it } from 'vitest';
import { profilZuCode } from '../src/profil/code';
import { aktuellesProfil, setzeProfil } from '../src/profil/aktuell';
import { neuesProfil } from '../src/profil/profil';
import { ProfilScreen } from '../src/ui/profilScreen';

describe('Profil-Bildschirm: Import', () => {
  beforeEach(() => setzeProfil(neuesProfil()));

  it('ersetzt das Profil erst nach Bestätigung', () => {
    const fremd = neuesProfil();
    fremd.name = 'OTTO';
    fremd.xp = 500;
    const s = new ProfilScreen();
    s.einfuegen(profilZuCode(fremd));
    expect(s.stufe).toBe('bestaetigen');
    expect(aktuellesProfil().xp).toBe(0);
    s.klick('nein');
    expect(aktuellesProfil().xp).toBe(0);
    s.einfuegen(profilZuCode(fremd));
    s.klick('ja');
    expect(aktuellesProfil()).toEqual(fremd);
    expect(s.stufe).toBe('start');
  });

  it('lehnt kaputten Code ab und ändert nichts', () => {
    const s = new ProfilScreen();
    s.einfuegen('PS1-quatsch-1234567');
    expect(s.stufe).toBe('start');
    expect(s.fehler).toBe(true);
    expect(aktuellesProfil()).toEqual(neuesProfil());
  });
});

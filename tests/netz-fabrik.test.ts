import { describe, expect, it } from 'vitest';
import { ONLINE_TEXTE } from '../src/i18n/online';
import { uebersetzeFehler } from '../src/net/peerFabrik';
import { NetzFehler } from '../src/net/peer-gemeinsam';

describe('peerFabrik: Fehlertexte', () => {
  const f = ONLINE_TEXTE.fehler;
  it('übersetzt NetzFehler in deutsche Meldungen', () => {
    expect(uebersetzeFehler(new NetzFehler('version'), true).message).toBe(f.abgelehnt.version);
    expect(uebersetzeFehler(new NetzFehler('voll'), true).message).toBe(f.abgelehnt.voll);
    expect(uebersetzeFehler(new NetzFehler('laeuft'), true).message).toBe(f.abgelehnt.laeuft);
    const mit = (typ?: string): string =>
      uebersetzeFehler(new NetzFehler('host-weg', 'x', typ), true).message;
    expect(mit('peer-unavailable')).toBe(f.nichtGefunden);
    expect(mit('zeit:checking')).toBe(`${f.keineDirekt} (checking)`);
    expect(mit('zu')).toBe(f.hostZu);
    expect(mit('network')).toBe(`${f.keinNetz} (network)`);
    expect(mit()).toBe(f.hostWeg);
    expect(uebersetzeFehler(new NetzFehler('host-weg', 'x', 'network'), false).message).toBe(
      `${f.keinNetz} (network)`,
    );
    expect(uebersetzeFehler(new Error('x'), true).message).toBe(f.keinNetz);
  });
});

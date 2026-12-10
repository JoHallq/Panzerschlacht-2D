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
    expect(uebersetzeFehler(new NetzFehler('host-weg', 'Unbekannter Code'), true).message).toBe(
      f.nichtGefunden,
    );
    expect(uebersetzeFehler(new NetzFehler('host-weg', 'Zeitüberschreitung'), true).message).toBe(
      f.keineAntwort,
    );
    expect(uebersetzeFehler(new NetzFehler('host-weg', 'x'), false).message).toBe(f.keinNetz);
    expect(uebersetzeFehler(new Error('x'), true).message).toBe(f.keinNetz);
  });
});

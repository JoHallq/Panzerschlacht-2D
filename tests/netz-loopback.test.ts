import { describe, expect, it } from 'vitest';
import type { NetzNachricht } from '../src/net/protokoll';
import { LoopbackHub } from '../src/net/transport';

const chat = (nr: number): NetzNachricht => ({ art: 'chat', text: `${nr}` });

describe('LoopbackHub', () => {
  it('stellt an alle zu, erst nach dem Takt, in Reihenfolge je Absender', () => {
    const hub = new LoopbackHub();
    const h = hub.teilnehmer('h');
    const a = hub.teilnehmer('a');
    const b = hub.teilnehmer('b');
    expect(a.host).toBe('h');
    expect(h.peers()).toEqual(['a', 'b']);
    const beiB: [string, number][] = [];
    b.beiNachricht((von, n) => n.art === 'chat' && beiB.push([von, Number(n.text)]));
    let wurf = 0;
    hub.verzoegerung = () => [3, 1, 2][wurf++ % 3]!;
    a.sende('alle', chat(1));
    a.sende('alle', chat(2));
    h.sende('b', chat(3));
    expect(beiB).toEqual([]);
    for (let i = 0; i < 5; i++) hub.takt();
    expect(beiB.filter(([v]) => v === 'a')).toEqual([
      ['a', 1],
      ['a', 2],
    ]);
    expect(beiB).toContainEqual(['h', 3]);
  });

  it('trennen und verbinden melden es und verwerfen Post an Getrennte', () => {
    const hub = new LoopbackHub();
    const h = hub.teilnehmer('h');
    const a = hub.teilnehmer('a');
    const meldungen: [string, boolean][] = [];
    h.beiVerbindung((p, v) => meldungen.push([p, v]));
    let angekommen = 0;
    a.beiNachricht(() => angekommen++);
    h.sende('a', chat(1));
    hub.trennen('a');
    hub.takt();
    expect(angekommen).toBe(0);
    expect(h.peers()).toEqual([]);
    hub.verbinden('a');
    h.sende('a', chat(2));
    hub.takt();
    expect(angekommen).toBe(1);
    expect(meldungen).toEqual([
      ['a', false],
      ['a', true],
    ]);
  });
});

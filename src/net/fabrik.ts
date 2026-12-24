/**
 * Austauschbare Fabrik für die Verbindung: Die Bildschirme kennen nur dieses Interface. Welle 2
 * liefert die echte Fabrik über PeerJS (peer.ts); bis dahin gibt es eine über LoopbackHub zum
 * Ausprobieren und eine, die „noch nicht verbunden“ meldet.
 */
import { CODE_LAENGE, peerIdVon, zufallsCode } from './code';
import { LobbyGast } from './lobbyGast';
import { loopbackGast, loopbackHost } from './loopbackHandschlag';
import { gespeicherterName } from './name';
import { LoopbackHub, type Transport } from './transport';

export interface NetzFabrik {
  /** Öffnet ein Match: Code und Transport des Hosts. */
  hosten(name: string): Promise<{ code: string; transport: Transport }>;
  /** Tritt dem Match mit diesem Code bei; wirft einen Error, wenn es nicht klappt. */
  beitreten(code: string, name: string): Promise<Transport>;
  /** Optional: wird jeden Frame gerufen (Loopback dreht damit seine Zeit weiter). */
  takt?(): void;
}

/** Fabrik für den Fall ohne Netz: meldet bei jedem Versuch einen Fehler. */
export const keineVerbindung: NetzFabrik = {
  hosten: () => Promise.reject(new Error('nichtVerfuegbar')),
  beitreten: () => Promise.reject(new Error('nichtVerfuegbar')),
};

export interface LoopbackOptionen {
  /** Namen von Test-Gästen, die dem eigenen Match automatisch beitreten und „bereit“ drücken. */
  testGaeste?: string[];
  hub?: () => LoopbackHub;
}

/**
 * Fabrik über LoopbackHub (alles im selben Browser): ein Hub je Code, der Host ist der erste
 * Teilnehmer. Test-Gäste treten dem eigenen Match nach dem Öffnen bei.
 */
export function loopbackFabrik(opt: LoopbackOptionen = {}): NetzFabrik {
  const hubs = new Map<string, LoopbackHub>();
  let gaeste = 0;
  return {
    hosten: (name) => {
      const code = zufallsCode();
      const hub = opt.hub?.() ?? new LoopbackHub();
      hubs.set(code, hub);
      const transport = loopbackHost(hub.teilnehmer(peerIdVon(code)), name || gespeicherterName());
      // Test-Gäste kommen kurz nach dem Öffnen dazu
      for (const g of opt.testGaeste ?? []) {
        const gt = loopbackGast(hub.teilnehmer(`${peerIdVon(code)}-gast-${gaeste++}`), g);
        const gast = new LobbyGast(gt);
        gast.beiAenderung(() => {
          if (gast.meinPlatz() && !gast.istBereit() && !gast.startDaten)
            gast.wunsch({ bereit: true });
        });
      }
      return Promise.resolve({ code, transport });
    },
    beitreten: async (code, name) => {
      const hub = hubs.get(code.toUpperCase());
      if (!hub || code.length !== CODE_LAENGE) throw new Error('nichtGefunden');
      const gast = loopbackGast(
        hub.teilnehmer(`${peerIdVon(code)}-gast-${gaeste++}`),
        name || gespeicherterName(),
      );
      try {
        await gast.handschlag; // klappt, sobald der Host antwortet (takt dreht die Zeit)
      } catch (e) {
        gast.schliessen();
        throw e;
      }
      return gast;
    },
    takt: () => {
      for (const hub of hubs.values()) {
        hub.takt();
      }
    },
  };
}

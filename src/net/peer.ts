/**
 * Transport über PeerJS/WebRTC (Etappe 3, Punkte 3.1 und 3.4). Stern um den Host: Gäste
 * verbinden sich nur mit dem Host, er reicht Nachrichten weiter (siehe transport.ts).
 *
 * Ablauf: Der Host öffnet mit hosten() einen Peer mit der id `panzerschlacht-2d-<code>`, der Gast
 * ruft beitreten(code, name). Beide schicken zuerst „hallo“ (Version, Name); bei falscher Version
 * lehnt der Host ab und beitreten() wirft einen NetzFehler mit grund 'version'. Das gilt auch
 * für den Annahme-Rückruf des Hosts (Transport.annahme): 'voll', 'laeuft'. Ein leerer Name wird
 * durch den gemerkten Namen ersetzt (name.ts).
 *
 * Verbindungsmeldungen: Fällt ein Gast weg, melden Host und Gäste beiVerbindung(gast, false);
 * kommt er mit derselben Peer-id wieder, true. Der Gast versucht bei Abbruch 30 s lang selbst,
 * sich wieder zu verbinden. Fällt der Host weg, meldet der Gast beiVerbindung(host, false).
 */
import { gespeicherterName } from './name';
import { GastTransport, handschlag } from './peer-gast';
import {
  NetzFehler,
  neuerCode,
  oeffnePeer,
  PEER_PRAEFIX,
  STANDARD_ZEITEN,
  type Zeiten,
} from './peer-gemeinsam';
import { HostTransport } from './peer-host';
import type { Transport } from './transport';

export { NetzFehler, neuerCode, PEER_PRAEFIX, STANDARD_ZEITEN, type Zeiten };

const MAX_VERSUCHE = 5;

/** Öffnet einen Host mit neuem Code; ist die id vergeben, kommt ein neuer Code (bis 5 Versuche). */
export async function hosten(
  name: string,
  zeiten: Zeiten = STANDARD_ZEITEN,
): Promise<{ transport: Transport; code: string }> {
  for (let versuch = 0; versuch < MAX_VERSUCHE; versuch++) {
    const code = neuerCode();
    try {
      const peer = await oeffnePeer(PEER_PRAEFIX + code);
      return {
        transport: new HostTransport(
          peer,
          PEER_PRAEFIX + code,
          name || gespeicherterName(),
          zeiten,
        ),
        code,
      };
    } catch (e) {
      if (!(e instanceof NetzFehler) || e.typ !== 'unavailable-id') throw e;
    }
  }
  throw new NetzFehler('host-weg', 'Kein freier Code gefunden');
}

/** Tritt dem Host mit diesem Code bei; wirft NetzFehler (version, voll, laeuft, host-weg ...). */
export async function beitreten(
  code: string,
  name: string,
  zeiten: Zeiten = STANDARD_ZEITEN,
): Promise<Transport> {
  const peer = await oeffnePeer();
  try {
    const hostId = PEER_PRAEFIX + code.trim().toUpperCase();
    const eigener = name || gespeicherterName();
    const erg = await handschlag(peer, hostId, eigener, zeiten.handschlagMs);
    return new GastTransport(peer, hostId, eigener, zeiten, erg);
  } catch (e) {
    peer.destroy();
    throw e;
  }
}

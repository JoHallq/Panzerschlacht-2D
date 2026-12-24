/**
 * Handschlag für den Loopback-Weg: bildet nach, was der PeerJS-Transport (peer-host.ts,
 * peer-gast.ts) selbst macht. Der Gast meldet sich mit `hallo` (Version, Name), der Host prüft
 * Version und Annahme-Rückruf (`annahme`: voll, läuft ...), antwortet mit seinem `hallo` oder
 * `abgelehnt` und gibt das hallo des Gastes an seine Rückrufe weiter (die Lobby liest den Namen).
 * Für Tests und `?netz=loopback`; die Lobby selbst kennt den Handschlag nicht mehr.
 */
import { NetzFehler } from './peer-gemeinsam';
import { NETZ_VERSION, type NetzNachricht } from './protokoll';
import type { Annahme, Transport } from './transport';

type NachrichtenRueckruf = (von: string, n: NetzNachricht) => void;

/** Host-Transport mit Handschlag; `annahme` ist wie beim PeerJS-Host austauschbar. */
export function loopbackHost(t: Transport, name: string): Transport {
  const angenommen = new Set<string>();
  const rueckrufe = new Set<NachrichtenRueckruf>();
  const w: Transport & { annahme: Annahme | null } = {
    ich: t.ich,
    host: t.host,
    annahme: null,
    peers: () => t.peers().filter((p) => angenommen.has(p)),
    sende: (an, n) => {
      if (an === 'alle') for (const p of angenommen) t.sende(p, n);
      else if (an !== t.ich) t.sende(an, n);
    },
    beiNachricht: (f) => {
      rueckrufe.add(f);
      return () => rueckrufe.delete(f);
    },
    beiVerbindung: (f) => t.beiVerbindung(f),
    schliessen: () => t.schliessen(),
  };
  t.beiNachricht((von, n) => {
    if (!angenommen.has(von)) {
      if (n.art !== 'hallo') return; // ohne Handschlag zählt nichts
      const grund = n.version !== NETZ_VERSION ? 'version' : (w.annahme?.(von, n) ?? null);
      if (grund) return t.sende(von, { art: 'abgelehnt', grund });
      angenommen.add(von);
      t.sende(von, { art: 'hallo', version: NETZ_VERSION, name });
    }
    for (const f of [...rueckrufe]) f(von, n);
  });
  return w;
}

/** Gast-Transport; `handschlag` klappt, wenn der Host sein hallo schickt, sonst NetzFehler. */
export interface LoopbackGast extends Transport {
  readonly handschlag: Promise<void>;
}

/**
 * Gast-Transport mit Handschlag. Nachrichten, die vor dem ersten Rückruf ankommen (der Host
 * schickt die Lobby gleich nach dem hallo), werden dem ersten Rückruf nachgeliefert.
 */
export function loopbackGast(t: Transport, name: string): LoopbackGast {
  const rueckrufe = new Set<NachrichtenRueckruf>();
  const wartend: [string, NetzNachricht][] = [];
  let ausgemacht = false;
  let ok: () => void = () => {};
  let nein: (e: NetzFehler) => void = () => {};
  const handschlag = new Promise<void>((a, b) => {
    ok = a;
    nein = b;
  });
  handschlag.catch(() => {}); // wer nicht wartet, soll keine unbehandelte Ablehnung bekommen
  t.beiNachricht((von, n) => {
    if (!ausgemacht && von === t.host) {
      if (n.art === 'hallo') {
        ausgemacht = true;
        return ok();
      }
      if (n.art === 'abgelehnt') {
        ausgemacht = true;
        return nein(new NetzFehler(n.grund));
      }
    }
    if (rueckrufe.size === 0) wartend.push([von, n]);
    else for (const f of [...rueckrufe]) f(von, n);
  });
  t.sende(t.host, { art: 'hallo', version: NETZ_VERSION, name });
  return {
    ich: t.ich,
    host: t.host,
    handschlag,
    peers: () => t.peers(),
    sende: (an, n) => t.sende(an, n),
    beiNachricht: (f) => {
      rueckrufe.add(f);
      for (const [von, n] of wartend.splice(0)) f(von, n);
      return () => rueckrufe.delete(f);
    },
    beiVerbindung: (f) => t.beiVerbindung(f),
    schliessen: () => t.schliessen(),
  };
}

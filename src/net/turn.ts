/**
 * ICE-Server für WebRTC: STUN (Adresse herausfinden) und, falls eingetragen, TURN über Metered
 * (Relais, wenn keine Direktverbindung zustande kommt, etwa im selben WLAN mit Firefox oder im
 * Mobilfunk). Die TURN-Zugangsdaten holt das Spiel erst beim ersten Online-Versuch bei Metered ab.
 *
 * Der API-Schlüssel steht hier offen im Code (ohne eigenen Server geht es nicht anders). Wer ihn
 * missbraucht, kann höchstens das kostenlose Monatskontingent aufbrauchen; dann geht nur das Relais
 * aus. Neuer Schlüssel im Metered-Dashboard, alten löschen, hier eintragen.
 */

/** Metered: Name der App (vor .metered.live) und API-Schlüssel; leer = kein TURN. */
export const METERED = { app: '', schluessel: '' };

/** STUN-Server: Über sie erfährt jeder Browser seine öffentliche Adresse (mehrere, falls einer klemmt). */
export const STUN_SERVER: RTCIceServer[] = [
  { urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] },
  { urls: 'stun:stun.cloudflare.com:3478' },
];

/** So lange wird höchstens auf Metered gewartet, danach geht es ohne TURN weiter. */
const WARTEN_MS = 4000;

let geholt: Promise<RTCIceServer[]> | null = null;

/** Alle ICE-Server; TURN-Zugangsdaten werden einmal pro Seitenaufruf geholt. */
export function iceServer(): Promise<RTCIceServer[]> {
  if (!METERED.app || !METERED.schluessel || typeof fetch === 'undefined') {
    return Promise.resolve(STUN_SERVER);
  }
  geholt ??= holeTurn().then(
    (turn) => [...STUN_SERVER, ...turn],
    () => {
      geholt = null; // beim nächsten Versuch neu probieren
      return STUN_SERVER;
    },
  );
  return geholt;
}

async function holeTurn(): Promise<RTCIceServer[]> {
  const url =
    `https://${METERED.app}.metered.live/api/v1/turn/credentials` +
    `?apiKey=${encodeURIComponent(METERED.schluessel)}`;
  const abbruch = new AbortController();
  const uhr = setTimeout(() => abbruch.abort(), WARTEN_MS);
  try {
    const antwort = await fetch(url, { signal: abbruch.signal });
    if (!antwort.ok) throw new Error(`Metered ${antwort.status}`);
    const liste = (await antwort.json()) as unknown;
    if (!Array.isArray(liste)) throw new Error('Metered: unerwartete Antwort');
    // Metered liefert auch eigene STUN-Einträge; nur TURN übernehmen
    return (liste as RTCIceServer[]).filter((s) =>
      [s.urls].flat().some((u) => typeof u === 'string' && u.startsWith('turn')),
    );
  } finally {
    clearTimeout(uhr);
  }
}

/**
 * ICE-Server für WebRTC: STUN (Adresse herausfinden) und, falls eingetragen, TURN über Metered
 * (Relais, wenn keine Direktverbindung zustande kommt, etwa im selben WLAN mit Firefox oder im
 * Mobilfunk). Die TURN-Zugangsdaten holt das Spiel erst beim ersten Online-Versuch bei Metered ab.
 *
 * App-Name und Schlüssel stehen nicht im Repo: Der Build auf GitHub setzt sie aus den Secrets
 * METERED_APP und METERED_KEY ein (pages.yml, als VITE_METERED_APP/VITE_METERED_KEY). Lokal geht es
 * über eine Datei .env.local mit diesen beiden VITE_-Zeilen (nicht committen). Im ausgelieferten
 * JavaScript ist der Schlüssel trotzdem lesbar; ohne eigenen Server geht es nicht anders. Mehr als
 * das kostenlose Monatskontingent kann ein Missbrauch nicht kosten, dann geht nur das Relais aus.
 * Abhilfe: neuer Schlüssel im Metered-Dashboard, alten löschen, Secret ändern.
 */

/** Metered: Name der App (vor .metered.live) und API-Schlüssel; leer = kein TURN. */
export const METERED = {
  app: (import.meta.env.VITE_METERED_APP as string | undefined) ?? '',
  schluessel: (import.meta.env.VITE_METERED_KEY as string | undefined) ?? '',
};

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

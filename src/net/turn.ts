/**
 * ICE-Server für WebRTC: STUN (Adresse herausfinden) und, falls eingetragen, ein TURN-Relais (wenn
 * keine Direktverbindung zustande kommt, etwa Firefox im selben WLAN oder im Mobilfunk). Gedacht für
 * ExpressTURN (kostenlos, feste Zugangsdaten), geht aber mit jedem TURN-Server mit Benutzer/Passwort.
 *
 * Die Zugangsdaten stehen nicht im Repo: Der Build auf GitHub setzt sie aus den Secrets TURN_URL,
 * TURN_USER und TURN_PASS ein (pages.yml, als VITE_TURN_URL/…_USER/…_PASS). Lokal geht es über eine
 * Datei .env.local mit diesen drei VITE_-Zeilen (nicht committen). Im ausgelieferten JavaScript sind
 * sie trotzdem lesbar; ohne eigenen Server geht es nicht anders. Bei Missbrauch: im Dashboard des
 * Anbieters neue Zugangsdaten erzeugen und die Secrets ändern.
 */

/** TURN-Server: Adresse (z. B. „relay1.expressturn.com:3478“, mehrere mit Komma), Benutzer, Passwort. */
export const TURN = {
  url: (import.meta.env.VITE_TURN_URL as string | undefined) ?? '',
  benutzer: (import.meta.env.VITE_TURN_USER as string | undefined) ?? '',
  passwort: (import.meta.env.VITE_TURN_PASS as string | undefined) ?? '',
};

/** STUN-Server: Über sie erfährt jeder Browser seine öffentliche Adresse (mehrere, falls einer klemmt). */
export const STUN_SERVER: RTCIceServer[] = [
  { urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] },
  { urls: 'stun:stun.cloudflare.com:3478' },
];

/**
 * TURN-Adressen aus dem eingetragenen Text: „turn:“ wird ergänzt, und zu jeder Adresse ohne
 * Transport-Angabe kommt die TCP-Variante dazu (falls UDP im Netz gesperrt ist).
 */
export function turnUrls(text: string): string[] {
  const urls: string[] = [];
  for (const roh of text.split(',')) {
    const t = roh.trim();
    if (!t) continue;
    const url = /^turns?:/.test(t) ? t : `turn:${t}`;
    urls.push(url);
    if (!url.includes('transport=')) urls.push(`${url}?transport=tcp`);
  }
  return urls;
}

/** Alle ICE-Server (STUN, dazu TURN, falls eingetragen). */
export function iceServer(): Promise<RTCIceServer[]> {
  const urls = turnUrls(TURN.url);
  if (urls.length === 0 || !TURN.benutzer || !TURN.passwort) return Promise.resolve(STUN_SERVER);
  return Promise.resolve([
    ...STUN_SERVER,
    { urls, username: TURN.benutzer, credential: TURN.passwort },
  ]);
}

/** Match-Code: 5 Zeichen ohne verwechselbare (kein I, O, 0, 1), Peer-id `panzerschlacht-2d-<code>`. */
export const CODE_ZEICHEN = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const CODE_LAENGE = 5;
export const PEER_VORSATZ = 'panzerschlacht-2d-';

/**
 * Neuer zufälliger Code (nicht Teil der Simulation). Ohne Zufallsquelle kommt er aus crypto
 * (32 Zeichen, also ohne Verzerrung per Rest); Tests geben eine feste Quelle mit.
 */
export function zufallsCode(zufall?: () => number): string {
  if (!zufall) {
    const zufaellig = crypto.getRandomValues(new Uint8Array(CODE_LAENGE));
    return Array.from(zufaellig, (z) => CODE_ZEICHEN[z % CODE_ZEICHEN.length]).join('');
  }
  let code = '';
  for (let i = 0; i < CODE_LAENGE; i++) {
    code += CODE_ZEICHEN[Math.floor(zufall() * CODE_ZEICHEN.length)]!;
  }
  return code;
}

/** Eingetippten oder eingefügten Text auf erlaubte Zeichen kürzen (Großbuchstaben). */
export function bereinigeCode(text: string): string {
  return [...text.toUpperCase()]
    .filter((z) => CODE_ZEICHEN.includes(z))
    .join('')
    .slice(0, CODE_LAENGE);
}

export function peerIdVon(code: string): string {
  return `${PEER_VORSATZ}${code}`;
}

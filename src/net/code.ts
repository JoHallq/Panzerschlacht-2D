/** Match-Code: 5 Zeichen ohne verwechselbare (kein I, O, 0, 1), Peer-id `panzerschlacht-2d-<code>`. */
export const CODE_ZEICHEN = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const CODE_LAENGE = 5;
export const PEER_VORSATZ = 'panzerschlacht-2d-';

/** Neuer zufälliger Code (zufällig, aber nicht Teil der Simulation). */
export function zufallsCode(zufall: () => number = Math.random): string {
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

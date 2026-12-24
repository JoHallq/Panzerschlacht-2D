/**
 * Profil als kopierbarer Code (4.1): „PS1-“, dann das Profil als Base64 (URL-sicher) und eine
 * kurze Prüfsumme. Tippfehler und abgeschnittene Codes fallen über die Prüfsumme auf; der Inhalt
 * wird beim Import mit bereinigeProfil geprüft.
 */
import { bereinigeProfil, type Profil } from './profil';

const PRAEFIX = 'PS1-';

function pruefsumme(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193) >>> 0;
  return h.toString(36).padStart(7, '0');
}

function nachBase64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function vonBase64(b64: string): string {
  const s = atob(b64.replace(/-/g, '+').replace(/_/g, '/'));
  return new TextDecoder('utf-8', { fatal: true }).decode(
    Uint8Array.from(s, (ch) => ch.charCodeAt(0)),
  );
}

/** Der Code zum Profil. */
export function profilZuCode(p: Profil): string {
  const daten = nachBase64(JSON.stringify(p));
  return `${PRAEFIX}${daten}-${pruefsumme(daten)}`;
}

/** Das Profil zum Code, oder null, wenn der Code kaputt oder fremd ist. */
export function codeZuProfil(code: string): Profil | null {
  const text = code.replace(/\s+/g, '');
  if (!text.startsWith(PRAEFIX)) return null;
  const rest = text.slice(PRAEFIX.length);
  const i = rest.lastIndexOf('-');
  if (i < 1) return null;
  const daten = rest.slice(0, i);
  if (!/^[A-Za-z0-9_-]+$/.test(daten) || pruefsumme(daten) !== rest.slice(i + 1)) return null;
  try {
    const roh: unknown = JSON.parse(vonBase64(daten));
    return typeof roh === 'object' && roh !== null && !Array.isArray(roh)
      ? bereinigeProfil(roh)
      : null;
  } catch {
    return null;
  }
}

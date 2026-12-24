/**
 * Eigene Maps aus dem Map-Editor: ein Höhenprofil mit PROFIL_PUNKTE Stützpunkten im Abstand
 * PROFIL_SCHRITT (dazwischen linear) und seine kurze Textform für den Map-Code. Nur ganze Zahlen.
 *
 * Kodierung je Zeichen (0–9, A–Z = 0 bis 35):
 *   0–12   Höhe wie beim vorigen Punkt, um -6 bis +6 verändert
 *   13–17  Höhe bleibt für die nächsten 3, 5, 9, 17 oder 33 Punkte
 *   18–35  erstes von zwei Zeichen für eine beliebige Höhe
 * Damit sind ebene und sanfte Maps kurz, die wildeste braucht 2 × PROFIL_PUNKTE Zeichen.
 */
export const PROFIL_SCHRITT = 16;
export const PROFIL_PUNKTE = 101;
/** Höchste Stelle der Oberfläche (kleinstes y): 25 % der Höhe, darüber bleibt Himmel zum Schießen. */
export const PROFIL_MIN = 225;
/** Tiefste Stelle, die ein Map-Code enthalten darf. Alte Codes reichen tiefer als der Fels. */
export const PROFIL_MAX = 840;
/** Tiefste Stelle, die der Editor malt: darunter bleiben ERDE_MIN Pixel Erde über dem Fels. */
export const PROFIL_TIEF = 740;

const DELTA = 6;
const LAUF_AB = 13;
const LAEUFE = [3, 5, 9, 17, 33] as const;
const ABSOLUT_AB = 18;
const ZEICHEN = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';

/** Höhe der Oberfläche in Spalte x, linear zwischen den Stützpunkten. */
export function hoeheBei(profil: readonly number[], x: number): number {
  const i = Math.min(Math.floor(x / PROFIL_SCHRITT), profil.length - 2);
  const a = profil[i]!;
  return a + Math.floor(((profil[i + 1]! - a) * (x - i * PROFIL_SCHRITT)) / PROFIL_SCHRITT);
}

/** Bringt eine Höhe in die erlaubten Grenzen (ganze Zahl). */
export function begrenzeHoehe(y: number): number {
  return Math.min(PROFIL_MAX, Math.max(PROFIL_MIN, Math.round(y)));
}

export function profilText(profil: readonly number[]): string {
  let text = '';
  let vorher: number | undefined;
  for (let i = 0; i < PROFIL_PUNKTE;) {
    const h = begrenzeHoehe(profil[i] ?? PROFIL_MAX);
    let gleich = 0;
    while (vorher === h && i + gleich < PROFIL_PUNKTE && profil[i + gleich] === h) gleich++;
    const lauf = LAEUFE.filter((n) => n <= gleich).length - 1;
    if (lauf >= 0) {
      text += ZEICHEN[LAUF_AB + lauf];
      i += LAEUFE[lauf]!;
      continue;
    }
    if (vorher !== undefined && Math.abs(h - vorher) <= DELTA) {
      text += ZEICHEN[h - vorher + DELTA];
    } else {
      const v = h - PROFIL_MIN;
      text += ZEICHEN[ABSOLUT_AB + Math.floor(v / 36)]! + ZEICHEN[v % 36];
    }
    vorher = h;
    i++;
  }
  return text;
}

/** Liest das Profil zurück; null, wenn der Text nicht genau PROFIL_PUNKTE gültige Höhen ergibt. */
export function profilAusText(text: string): number[] | null {
  const profil: number[] = [];
  for (let k = 0; k < text.length; k++) {
    const c = ZEICHEN.indexOf(text[k]!);
    if (c < 0 || profil.length >= PROFIL_PUNKTE) return null;
    const vorher = profil[profil.length - 1];
    if (c >= ABSOLUT_AB) {
      const rest = ZEICHEN.indexOf(text[++k] ?? '?');
      if (rest < 0) return null;
      profil.push(PROFIL_MIN + (c - ABSOLUT_AB) * 36 + rest);
    } else if (vorher === undefined) {
      return null;
    } else if (c >= LAUF_AB) {
      for (let n = 0; n < LAEUFE[c - LAUF_AB]!; n++) profil.push(vorher);
    } else {
      profil.push(vorher + c - DELTA);
    }
    const neu = profil[profil.length - 1]!;
    if (neu < PROFIL_MIN || neu > PROFIL_MAX) return null;
  }
  return profil.length === PROFIL_PUNKTE ? profil : null;
}

/** Vierstellige Prüfsumme gegen Tippfehler und abgeschnittene Codes (FNV-1a). */
export function codePruefung(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193) >>> 0;
  let aus = '';
  for (let i = 0; i < 4; i++) {
    aus += ZEICHEN[h % 36];
    h = Math.floor(h / 36);
  }
  return aus;
}

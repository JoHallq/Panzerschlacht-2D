/** Lautstärke von Ton und Musik (in Prozent) und Stummschaltung, im Browser gemerkt. */
export interface Lautstaerke {
  ton: number;
  musik: number;
  stumm: boolean;
}

export type Regler = 'ton' | 'musik';

export const LAUTSTAERKE_SCHLUESSEL = 'panzerschlacht.ton';
/** Ein Druck auf + oder − ändert so viele Prozent. */
export const SCHRITT = 10;
export const STANDARD: Readonly<Lautstaerke> = { ton: 70, musik: 40, stumm: false };

/** Auf 0 bis 100 begrenzen; Unsinn wird zum Ersatzwert. */
function prozent(wert: unknown, ersatz: number): number {
  if (typeof wert !== 'number' || !Number.isFinite(wert)) return ersatz;
  return Math.max(0, Math.min(100, Math.round(wert)));
}

export function ladeLautstaerke(): Lautstaerke {
  try {
    const s = localStorage.getItem(LAUTSTAERKE_SCHLUESSEL);
    if (s) {
      const d = JSON.parse(s) as Partial<Record<keyof Lautstaerke, unknown>>;
      return {
        ton: prozent(d.ton, STANDARD.ton),
        musik: prozent(d.musik, STANDARD.musik),
        stumm: d.stumm === true,
      };
    }
  } catch {
    // ohne Speicher oder mit kaputtem Eintrag: Standard
  }
  return { ...STANDARD };
}

export function speichereLautstaerke(l: Lautstaerke): void {
  try {
    localStorage.setItem(LAUTSTAERKE_SCHLUESSEL, JSON.stringify(l));
  } catch {
    // nicht schlimm
  }
}

/** Einen Regler um einen Schritt verstellen; wer verstellt, will auch hören. */
export function verstellt(l: Lautstaerke, regler: Regler, richtung: number): Lautstaerke {
  const wert = prozent(l[regler] + Math.sign(richtung) * SCHRITT, l[regler]);
  return { ...l, [regler]: wert, stumm: false };
}

/** Faktor für den Verstärker: leise Stufen fein, laute grob (so hört es das Ohr). */
export function verstaerkung(l: Lautstaerke, regler: Regler): number {
  return l.stumm ? 0 : (l[regler] / 100) ** 1.6;
}

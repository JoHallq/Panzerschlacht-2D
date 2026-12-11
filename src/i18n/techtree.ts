/** Texte des Bildschirms „Tech-Tree“ (4.4) und der Einstellung im Game Creator. */
export const TECHTREE_TEXTE = {
  knopfHome: 'TECH-TREE',
  tasteHome: 'T',
  titel: 'TECH-TREE',
  untertitel: 'Klick auf einen Ast: ein Punkt im nächsten offenen Feld',
  punkte: (n: number): string => `PUNKTE ÜBRIG: ${n}`,
  verteilt: (n: number, max: number): string => `VERTEILT: ${n} / ${max}`,
  zurueck: 'ZURÜCK',
  zuruecksetzen: 'ZURÜCKSETZEN',
  keinPunkt: 'Keine Punkte mehr: spiele weiter, jedes Level gibt einen Punkt',
  voll: 'Dieser Ast ist voll ausgebaut',
  aeste: { chassis: 'CHASSIS', ketten: 'KETTEN', waffe: 'WAFFE' },
  knoten: 'KNOTEN',
  spezial: (n: number): string => `SPEZIAL ${n}`,
  /** Kurztexte der Spezials je Ast (Reihenfolge wie im Dokument). */
  spezials: {
    chassis: [
      '5 % pro Zug: +5 Rüstung',
      '5 % pro Zug: +5 Leben',
      '5 % pro Zug: +5 Leben, +5 Rüstung',
    ],
    ketten: ['+10 % Treibstoff', '+20 % Treibstoff', '+30 % Treibstoff'],
    waffe: ['+0,1 Krit-Schaden', '+0,15 Krit-Schaden', '+0,25 Krit-Schaden'],
  },
  /** Was die Knoten bewirken (unter dem Astnamen). */
  wirkung: {
    chassis: 'Rüstung zum Start, voll 40 % der Leben',
    ketten: 'Steigung: 40° ohne, 80° voll',
    waffe: 'Krit-Chance: 2 % ohne, 20 % voll',
  },
  jetzt: {
    chassis: (prozent: number): string => `JETZT: ${prozent} % RÜSTUNG ZUM START`,
    ketten: (grad: number, treibstoff: number): string =>
      `JETZT: ${grad}° STEIGUNG · ${treibstoff} % TREIBSTOFF`,
    waffe: (chance: number, faktor: string): string =>
      `JETZT: ${chance} % KRIT · SCHADEN ×${faktor}`,
  },
  krit: 'KRIT',
  /** Zeile im Game Creator. */
  creatorZeile: 'TECH-TREE',
} as const;

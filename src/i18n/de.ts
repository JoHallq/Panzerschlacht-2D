/** Alle Spieltexte auf Deutsch. Weitere Sprachen bekommen eine Datei mit derselben Form. */
export const TEXTE = {
  runde: 'RUNDE',
  wind: 'WIND',
  treibstoff: 'TREIBSTOFF',
  /** Namen der Teams nach Farbe, Index = Team. */
  teams: ['BLAU', 'ROT'],
  istDran: (team: string) => `${team} IST DRAN`,
  gewinnt: (team: string) => `${team} GEWINNT`,
  unentschieden: 'UNENTSCHIEDEN',
  neuesMatch: 'Enter: neues Match',
} as const;

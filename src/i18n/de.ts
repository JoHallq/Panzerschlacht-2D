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
  botStufe: (stufe: string) => `BOT: ${stufe} (B ÄNDERT)`,
  botStufen: { leicht: 'LEICHT', mittel: 'MITTEL', schwer: 'SCHWER', unmoeglich: 'UNMÖGLICH' },
  leben: 'LEBEN',
  ruestung: 'RÜSTUNG',
  feuer: 'FEUER',
  feuerTaste: 'LEERTASTE',
  /** Items in der Leiste unten (kommen in Etappe 2). */
  items: ['Schild', 'Sprung', 'Reparatur', 'Radar'],
} as const;

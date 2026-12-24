/** Alle Spieltexte auf Deutsch. Weitere Sprachen bekommen eine Datei mit derselben Form. */
export const TEXTE = {
  lavaSteigt: 'LAVA STEIGT',
  runde: (n: number) => `RUNDE ${n}`,
  punkte: 'PUNKTE',
  /** Namen der Teams, Index = Team; Team 0 ist immer deins. */
  teams: ['DEIN TEAM', 'TEAM B', 'TEAM C', 'TEAM D'],
  /** Online gibt es kein „dein“ Team: Teams heißen nach Buchstaben. */
  teamsOnline: ['TEAM A', 'TEAM B', 'TEAM C', 'TEAM D'],
  /** Namen über den Panzern: du bist Panzer 0, die Bots sind durchnummeriert. */
  du: 'DU',
  bot: (n: number) => `BOT ${n}`,
  dummy: (n: number) => `DUMMY ${n}`,
  derDummy: 'DUMMY',
  /** Titel der Punktetafel im Training: ausgeteilter Schaden. */
  schaden: 'SCHADEN',
  trainingEnde: 'TRAINING BEENDET',
  /** Im schnellen 1 gegen 1 heißt der einzige Bot einfach so. */
  derBot: 'BOT',
  gewinnt: (wer: string) => `${wer} GEWINNT`,
  duGewinnst: 'DU GEWINNST',
  unentschieden: 'UNENTSCHIEDEN',
  botStufen: { leicht: 'LEICHT', mittel: 'MITTEL', schwer: 'SCHWER', unmoeglich: 'UNMÖGLICH' },
  ruestung: 'RÜSTUNG',
  feuer: 'FEUERN',
  /** XP, die du in diesem Match schon gesammelt hast. */
  matchXp: (n: number) => `+ ${n} XP`,
  /** Große Knöpfe der Leiste, die Waffen-Raster und Items aufklappen. */
  waffeKnopf: 'WAFFEN',
  itemsKnopf: 'ITEMS',
  /** Items in der Leiste unten (Reihenfolge wie ITEM_ARTEN) und ihre Tasten. */
  items: ['Schild', 'Sprung', 'Reparatur', 'Radar'],
  itemTasten: ['F', 'J', 'H', 'R'],
  keineWaffen: 'KEINE WAFFEN MEHR',
  sprungHinweis: 'SPRUNG: ZIEL IM KREIS ANKLICKEN (ESC ABBRECHEN)',

  // Startbildschirm
  titel: 'PANZERSCHLACHT',
  titelZusatz: '2D',
  spielenTaste: 'ENTER',
  eigenesTaste: 'E',
  botStufeWahl: 'BOTSTUFE',
  steuerung: 'STEUERUNG',
  steuerungListe: [
    ['Zielen', 'Im Kreis um deinen Panzer ziehen'],
    ['', 'oder ←/→ Winkel (Umschalt: halbe Grad), ↑/↓ Kraft'],
    ['Fahren', 'A / D'],
    ['Waffe', '1 bis 0, Q/E oder Klick in der Leiste (Mausrad blättert)'],
    ['Items', 'F Schild, J Sprung, H Reparatur, R Radar oder Klick'],
    ['Schießen', 'Leertaste oder FEUERN (rot = du bist dran)'],
    ['Chat', 'T (nur online)'],
    ['Pause', 'Esc'],
  ],

  // Pause
  pause: 'PAUSE',
  weiter: 'WEITER',
  aufgeben: 'AUFGEBEN',
  escTaste: 'ESC',

  // Ergebnis
  sieg: 'SIEG',
  niederlage: 'NIEDERLAGE',
  aufgegeben: 'AUFGEGEBEN',
  ergebnisZeile: (runden: number, stufe?: string) =>
    `${runden} ${runden === 1 ? 'RUNDE' : 'RUNDEN'}${stufe ? ` · BOT: ${stufe}` : ''}`,
  platz: 'Platz',
  zeilen: {
    schuesse: 'Schüsse',
    treffer: 'Treffer',
    ausgeteilt: 'Schaden ausgeteilt',
    eingesteckt: 'Schaden eingesteckt',
    punkte: 'Punkte',
  },
  nochmal: 'NOCHMAL',
  menue: 'MENÜ',
} as const;

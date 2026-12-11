/** Alle Spieltexte auf Deutsch. Weitere Sprachen bekommen eine Datei mit derselben Form. */
export const TEXTE = {
  runde: 'RUNDE',
  punkte: 'PUNKTE',
  wind: 'WIND',
  treibstoff: 'TREIBSTOFF',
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
  duBistDran: 'DU BIST DRAN',
  warteAufAndere: 'WARTE AUF DIE ANDEREN',
  alleZielen: 'ALLE ZIELEN',
  istDran: (wer: string) => `${wer} IST DRAN`,
  gewinnt: (wer: string) => `${wer} GEWINNT`,
  duGewinnst: 'DU GEWINNST',
  unentschieden: 'UNENTSCHIEDEN',
  botStufe: (stufe: string) => `BOT: ${stufe}`,
  botStufen: { leicht: 'LEICHT', mittel: 'MITTEL', schwer: 'SCHWER', unmoeglich: 'UNMÖGLICH' },
  leben: 'LEBEN',
  ruestung: 'RÜSTUNG',
  feuer: 'FEUER',
  /** Große Knöpfe der Leiste, die Waffen-Raster und Items aufklappen. */
  waffeKnopf: 'WAFFE',
  itemsKnopf: 'ITEMS',
  feuerTaste: 'LEERTASTE',
  /** Items in der Leiste unten (Reihenfolge wie ITEM_ARTEN) und ihre Tasten. */
  items: ['Schild', 'Sprung', 'Reparatur', 'Radar'],
  itemTasten: ['F', 'J', 'H', 'R'],
  keineWaffen: 'KEINE WAFFEN MEHR',
  sprungHinweis: 'SPRUNG: ZIEL IM KREIS ANKLICKEN (ESC ABBRECHEN)',

  // Startbildschirm
  titel: 'PANZERSCHLACHT',
  titelZusatz: '2D',
  untertitel: 'Artillerie mit Panzern. Du bist Blau, Rot ist der Bot.',
  spielenGegenBot: 'SPIELEN GEGEN BOT',
  spielenTaste: 'ENTER',
  eigenesMatch: 'EIGENES MATCH',
  eigenesTaste: 'E',
  karriere: 'KARRIERE',
  karriereTaste: 'K',
  forschung: 'FORSCHUNG',
  forschungTaste: 'F',
  botStufeWahl: 'BOT-STUFE',
  botStufeTasten: '← / →',
  steuerung: 'STEUERUNG',
  steuerungListe: [
    ['Zielen', 'Im Kreis um deinen Panzer ziehen'],
    ['', 'oder ←/→ Winkel (Umschalt: fein), ↑/↓ Kraft'],
    ['Fahren', 'A / D'],
    ['Waffe', '1 bis 0, Q/E oder Klick in der Leiste (Mausrad blättert)'],
    ['Items', 'F Schild, J Sprung, H Reparatur, R Radar oder Klick'],
    ['Schießen', 'Leertaste oder roter Feuer-Knopf'],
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

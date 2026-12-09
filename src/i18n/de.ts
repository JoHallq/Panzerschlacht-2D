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
  botStufe: (stufe: string) => `BOT: ${stufe}`,
  botStufen: { leicht: 'LEICHT', mittel: 'MITTEL', schwer: 'SCHWER', unmoeglich: 'UNMÖGLICH' },
  leben: 'LEBEN',
  ruestung: 'RÜSTUNG',
  feuer: 'FEUER',
  feuerTaste: 'LEERTASTE',
  /** Items in der Leiste unten (kommen in Etappe 2). */
  items: ['Schild', 'Sprung', 'Reparatur', 'Radar'],

  // Startbildschirm
  titel: 'PANZERSCHLACHT',
  titelZusatz: '2D',
  untertitel: 'Artillerie mit Panzern. Du bist Blau, Rot ist der Bot.',
  spielenGegenBot: 'SPIELEN GEGEN BOT',
  spielenTaste: 'ENTER',
  botStufeWahl: 'BOT-STUFE',
  botStufeTasten: '← / →',
  steuerung: 'STEUERUNG',
  steuerungListe: [
    ['Zielen', 'Im Kreis um deinen Panzer ziehen'],
    ['', 'oder ←/→ Winkel (Umschalt: fein), ↑/↓ Kraft'],
    ['Fahren', 'A / D'],
    ['Waffe', '1 bis 5 oder Klick in der Leiste'],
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
  ergebnisZeile: (runden: number, stufe: string) =>
    `${runden} ${runden === 1 ? 'RUNDE' : 'RUNDEN'} · BOT: ${stufe}`,
  spalteDu: 'DU',
  spalteBot: 'BOT',
  zeilen: {
    schuesse: 'Schüsse',
    treffer: 'Treffer',
    ausgeteilt: 'Schaden ausgeteilt',
    eingesteckt: 'Schaden eingesteckt',
  },
  nochmal: 'NOCHMAL',
  menue: 'MENÜ',
} as const;

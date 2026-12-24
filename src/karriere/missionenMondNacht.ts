/**
 * Missionen der Gebiete Mond und Nacht (je 5; die Bosse stehen in bossMissionen.ts). Die Umgebung
 * kommt vom Gebiet (missionen.ts), hier stehen nur die Abweichungen vom Standard.
 * Map-Indizes wie in missionen.ts, dazu 9 Sägezahn und 10 Schräge.
 */
import type { BotLevel } from '../bot/bot';
import type { BotEintrag } from '../ui/einstellungen';
import type { Rohdaten } from './missionen';

const bot = (team: number, stufe: BotLevel): BotEintrag => ({ team, stufe });

export const MOND_MISSIONEN: Rohdaten[] = [
  {
    name: 'ERSTE LANDUNG',
    text: 'Halbe Schwerkraft, kein Wind: Deine Schüsse fliegen viel weiter als gewohnt.',
    runden3: 14,
    gegnerLeben: 75,
    e: { bots: [bot(1, 'mittel')], mapIndex: 1, seed: 301, runden: 20 },
  },
  {
    name: 'KRATERRAND',
    text: 'Jeder gegen jeden in der Senke. Zwei Gegner, und jeder Schuss hängt lange in der Luft.',
    runden3: 21,
    e: {
      modus: 'ffa',
      bots: [bot(1, 'leicht'), bot(2, 'mittel')],
      mapIndex: 7,
      seed: 307,
      leben: 2,
      runden: 25,
    },
  },
  {
    name: 'SÄGEKAMM',
    text: 'Du und ein Verbündeter gegen zwei Gegner zwischen den Zacken.',
    runden3: 18,
    gegnerLeben: 75,
    e: {
      bots: [bot(0, 'mittel'), bot(1, 'mittel'), bot(1, 'mittel')],
      mapIndex: 9,
      seed: 311,
      runden: 25,
    },
  },
  {
    name: 'STAUBSAMMLER',
    text: 'Wer auf der Schräge die meisten Punkte holt, gewinnt. Bumper werfen Geschosse zurück.',
    runden3: 12,
    e: {
      spielart: 'punkte',
      modus: 'ffa',
      bots: [bot(1, 'leicht'), bot(2, 'mittel')],
      mapIndex: 10,
      seed: 317,
      bumper: true,
      runden: 12,
    },
  },
  {
    name: 'GLUTMEER',
    text: 'Ab Runde 8 steigt die Lava. Wer am Rundenende darin steht, verliert Leben.',
    runden3: 17,
    gegnerLeben: 75,
    e: { bots: [bot(1, 'mittel')], mapIndex: 6, seed: 323, leben: 2, lavaAb: 8, runden: 30 },
  },
];

export const NACHT_MISSIONEN: Rohdaten[] = [
  {
    name: 'ERSTE WACHE',
    text: 'Stockdunkel. Du siehst nur deine Umgebung, Geschosse und Explosionen.',
    runden3: 14,
    gegnerLeben: 80,
    e: { bots: [bot(1, 'mittel')], mapIndex: 0, seed: 401, runden: 20 },
  },
  {
    name: 'LICHTSPUREN',
    text: 'Jeder gegen jeden. Jede Explosion verrät für einen Moment, wer wo steht.',
    runden3: 16,
    gegnerLeben: 80,
    e: {
      modus: 'ffa',
      bots: [bot(1, 'leicht'), bot(2, 'mittel')],
      mapIndex: 2,
      seed: 409,
      windMax: 8,
      runden: 25,
    },
  },
  {
    name: 'NACHTPATROUILLE',
    text: 'Ein Verbündeter und du suchen zwei Gegner im Gebirge.',
    runden3: 22,
    gegnerLeben: 70,
    e: {
      bots: [bot(0, 'mittel'), bot(1, 'mittel'), bot(1, 'mittel')],
      mapIndex: 3,
      seed: 419,
      leben: 2,
      windMax: 8,
      runden: 25,
    },
  },
  {
    name: 'STERNENJAGD',
    text: 'Punkte sammeln im Dunkeln: Jeder Treffer zählt, niemand fällt.',
    runden3: 12,
    e: {
      spielart: 'punkte',
      modus: 'ffa',
      bots: [bot(1, 'leicht'), bot(2, 'mittel')],
      mapIndex: 9,
      seed: 421,
      windMax: 8,
      runden: 12,
    },
  },
  {
    name: 'GLUT IM DUNKELN',
    text: 'Ab Runde 8 steigt die Lava und leuchtet dir den Weg nach oben.',
    runden3: 18,
    gegnerLeben: 80,
    e: { bots: [bot(1, 'mittel')], mapIndex: 0, seed: 431, leben: 2, lavaAb: 8, runden: 30 },
  },
];

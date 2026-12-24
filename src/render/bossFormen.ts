/**
 * Aussehen der fünf Boss-Panzer (Etappe 4, Welle 3): eigene Low-Poly-Formen und Farben, größer
 * gezeichnet als normale Panzer. Koordinaten wie in panzerFormen.ts. Nur Anzeige: die Trefferfläche
 * der Simulation bleibt unverändert. Panzer leuchten nie; nur der Schild (render/boss.ts) leuchtet.
 */
import type { BossArt } from '../sim/bossTypen';
import type { RohrForm, RumpfForm } from './panzerFormen';

export interface BossStil {
  rumpf: RumpfForm;
  rohr: RohrForm;
  /** Grundfarbe des Rumpfs. */
  farbe: string;
  /** Zweite Farbe für Schmuckflächen (Turmplatte). */
  akzent: string;
  /** Faktor auf die Größe eines normalen Panzers, nur maßvoll größer. */
  groesse: number;
}

export const BOSS_STILE: Record<BossArt, BossStil> = {
  // Sandkoloss: breit, kantig, schwere Doppelmündung, Sandstein mit Messingplatte
  koloss: {
    rumpf: {
      rumpf: [
        [-25, -1],
        [-20, -13],
        [20, -13],
        [27, -2],
        [22, 4],
        [-22, 4],
      ],
      turm: [
        [-13, -13],
        [-9, -25],
        [9, -25],
        [14, -13],
      ],
      linien: [
        [
          [-20, -13],
          [0, -4],
          [20, -13],
        ],
        [
          [-22, 4],
          [-14, -2],
        ],
        [
          [22, 4],
          [14, -2],
        ],
        [
          [-9, -25],
          [0, -19],
          [9, -25],
        ],
      ],
    },
    rohr: {
      teile: [
        [0, -3.4, 15, 6.8],
        [12, -4.6, 5, 9.2],
      ],
      spitze: 3,
    },
    farbe: '#b08d4a',
    akzent: '#6e5a2c',
    groesse: 1.3,
  },
  // Frostriese: Kristallturm mit Zacken, langes Rohr, Eisblau
  frost: {
    rumpf: {
      rumpf: [
        [-23, -3],
        [-16, -14],
        [0, -17],
        [17, -14],
        [25, -3],
        [19, 4],
        [-19, 4],
      ],
      turm: [
        [-11, -14],
        [-7, -22],
        [-3, -30],
        [1, -23],
        [6, -27],
        [11, -14],
      ],
      linien: [
        [
          [-16, -14],
          [-6, -3],
          [0, -17],
        ],
        [
          [17, -14],
          [8, -3],
          [0, -17],
        ],
        [
          [-3, -30],
          [-3, -14],
        ],
      ],
    },
    rohr: { teile: [[0, -2.2, 21, 4.4]], spitze: 3 },
    farbe: '#8fc7e6',
    akzent: '#3f6f98',
    groesse: 1.25,
  },
  // Lavafürst: dunkler Basalt, Hörner am Turm, glutrote Streifen, Doppelrohr
  lava: {
    rumpf: {
      rumpf: [
        [-23, -2],
        [-18, -13],
        [-9, -16],
        [9, -16],
        [19, -13],
        [26, -2],
        [20, 4],
        [-20, 4],
      ],
      turm: [
        [-11, -16],
        [-14, -28],
        [-6, -22],
        [6, -22],
        [14, -28],
        [11, -16],
      ],
      linien: [
        [
          [-18, -13],
          [-10, -4],
          [10, -4],
          [19, -13],
        ],
        [
          [-14, -28],
          [-6, -22],
        ],
        [
          [14, -28],
          [6, -22],
        ],
      ],
    },
    rohr: {
      teile: [
        [0, -4.2, 16, 3.2],
        [0, 1, 16, 3.2],
      ],
      spitze: 3,
    },
    farbe: '#5b2f2a',
    akzent: '#d9552b',
    groesse: 1.25,
  },
  // Kraterkönig: Mondgrau, runde Kuppel mit Krone, Federbeine an den Seiten
  krater: {
    rumpf: {
      rumpf: [
        [-20, -4],
        [-15, -13],
        [15, -13],
        [20, -4],
        [27, 4],
        [18, 1],
        [-18, 1],
        [-27, 4],
      ],
      turm: [
        [-13, -13],
        [-12, -27],
        [-6, -21],
        [0, -31],
        [6, -21],
        [12, -27],
        [13, -13],
      ],
      linien: [
        [
          [-15, -13],
          [-8, -5],
          [8, -5],
          [15, -13],
        ],
        [
          [-20, -4],
          [-27, 4],
        ],
        [
          [20, -4],
          [27, 4],
        ],
      ],
    },
    rohr: {
      teile: [
        [0, -3, 17, 6],
        [14, -4.4, 4, 8.8],
      ],
      spitze: 3,
    },
    farbe: '#a7adba',
    akzent: '#d8b24a',
    groesse: 1.25,
  },
  // Nachtmahr: tiefes Violett, gezackte Flügel, schlankes Rohr
  nacht: {
    rumpf: {
      rumpf: [
        [-28, -9],
        [-18, -8],
        [-14, -16],
        [0, -12],
        [14, -16],
        [18, -8],
        [28, -9],
        [20, 4],
        [-20, 4],
      ],
      turm: [
        [-10, -13],
        [-13, -29],
        [-4, -20],
        [4, -20],
        [13, -29],
        [10, -13],
      ],
      linien: [
        [
          [-28, -9],
          [-14, -3],
          [0, -12],
          [14, -3],
          [28, -9],
        ],
        [
          [-6, -18],
          [-2, -16],
        ],
        [
          [6, -18],
          [2, -16],
        ],
      ],
    },
    rohr: { teile: [[0, -2, 22, 4]], spitze: 3 },
    farbe: '#3b3168',
    akzent: '#9a7cff',
    groesse: 1.25,
  },
};

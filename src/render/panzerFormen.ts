/**
 * Die Formen des Panzers (Garage, 4.5): Rumpf und Turm als Low-Poly-Polygone, Rohre. Koordinaten
 * wie in tank.ts (Vorlagen-Einheiten, x nach vorn, Kettenmitte bei y = 0); Trefferflächen der
 * Simulation bleiben unberührt. Die erste Form jeder Liste ist das alte Aussehen.
 */
export type P = [number, number];

export interface RumpfForm {
  rumpf: P[];
  turm: P[];
  /** Helle Linien: Kettenschürze und Rumpfkante. */
  linien: P[][];
}

export const RUMPF_FORMEN: readonly RumpfForm[] = [
  // Standard
  {
    rumpf: [
      [-20, -2],
      [-15, -12],
      [15, -12],
      [21, -2],
      [16, 3],
      [-16, 3],
    ],
    turm: [
      [-9, -12],
      [-6, -21],
      [6, -22],
      [10, -12],
    ],
    linien: [
      [
        [-15, -12],
        [0, -2],
        [15, -12],
      ],
      [
        [-16, 3],
        [-10, -2],
      ],
      [
        [16, 3],
        [10, -2],
      ],
    ],
  },
  // Keil: flach und lang
  {
    rumpf: [
      [-22, -1],
      [-14, -10],
      [16, -10],
      [24, -3],
      [18, 3],
      [-18, 3],
    ],
    turm: [
      [-8, -10],
      [-4, -19],
      [8, -19],
      [11, -10],
    ],
    linien: [
      [
        [-14, -10],
        [2, -1],
        [16, -10],
      ],
      [
        [18, 3],
        [11, -1],
      ],
      [
        [-18, 3],
        [-11, -1],
      ],
    ],
  },
  // Kasten: eckig und hoher Turm
  {
    rumpf: [
      [-21, -2],
      [-20, -12],
      [20, -12],
      [21, -2],
      [17, 3],
      [-17, 3],
    ],
    turm: [
      [-10, -12],
      [-9, -22],
      [9, -22],
      [10, -12],
    ],
    linien: [
      [
        [-20, -7],
        [20, -7],
      ],
      [
        [-17, 3],
        [-11, -2],
      ],
      [
        [17, 3],
        [11, -2],
      ],
    ],
  },
  // Jäger: schräge Front, Turm hinten
  {
    rumpf: [
      [-19, -3],
      [-14, -14],
      [8, -14],
      [23, -5],
      [18, 3],
      [-17, 3],
    ],
    turm: [
      [-8, -14],
      [-6, -23],
      [4, -23],
      [8, -14],
    ],
    linien: [
      [
        [-14, -14],
        [0, -3],
        [8, -14],
      ],
      [
        [18, 3],
        [12, -2],
      ],
    ],
  },
];

/** Das Rohr, gezeichnet im Rohr-Koordinatensystem (0, 0 = Drehpunkt, x entlang des Rohrs). */
export interface RohrForm {
  /** Rechtecke (x, y, Länge, Dicke); das Letzte zählt für die Spitze. */
  teile: [number, number, number, number][];
  /** Länge der Spitze in Teamfarbe, wenn der Rumpf eine eigene Farbe hat. */
  spitze: number;
}

export const ROHR_FORMEN: readonly RohrForm[] = [
  { teile: [[0, -1.8, 15, 3.6]], spitze: 3 },
  // kurz und dick
  { teile: [[0, -2.8, 11, 5.6]], spitze: 3 },
  // lang und dünn, mit Mündungsbremse
  {
    teile: [
      [0, -1.3, 17, 2.6],
      [14.5, -2.4, 4.5, 4.8],
    ],
    spitze: 2,
  },
  // doppelt
  {
    teile: [
      [0, -3.2, 15, 2.4],
      [0, 0.8, 15, 2.4],
    ],
    spitze: 3,
  },
];

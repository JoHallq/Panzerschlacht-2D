/**
 * Waffen, Paket 2 (Schritt 2.5): Aufteilen, Rollen, Rutschen, Funken, Hüpfburg.
 * Familie für Familie, Stufen aufsteigend. Schaden und Geländewirkung aus dem Design-Dokument,
 * Radien nach der Faustregel „je mehr und kleiner die Teile, desto kleiner der Radius“.
 * Ananasregen und Kakteenhagel (Leuchtsignal) kommen in Paket 3.
 *
 * Sprengwaffen (blastOnTank) sind nur die Ananas-Granaten. Alles andere macht am Panzer nur
 * Schaden. Bausteine und ihre Werte: sim/bausteine/*.ts.
 */
import { BASIS, type BausteinRef, type WaffenDaten } from './typ';

/** Ananas-Granate: prallt ab (bounces) und sprengt auch am Panzer. */
const GRANATE = { ...BASIS, blastOnTank: true };

/** Bruchstücke fliegen hoch und zur Seite weg und zerplatzen beim Aufprall. */
const bruch = (teile: number, tempo: number, extra: Partial<BausteinRef> = {}): BausteinRef[] => [
  { art: 'aufteilen', wann: 'aufschlag', teile, tempo, hoch: 8192, ...extra },
];

/** Rollt am Boden: tempo in 1/256 Pixel pro Tick, weg in Pixeln. */
const roll = (weg: number, extra: Partial<BausteinRef> = {}): BausteinRef[] => [
  { art: 'rollen', tempo: 512, weg, ...extra },
];

export const PAKET2: WaffenDaten[] = [
  // Familie Ananas: prallt 4-mal ab, explodiert beim 5. Bodenkontakt; höhere Stufen setzen Granaten frei
  { ...GRANATE, name: 'Ananas', familie: 'Ananas', bounces: 4, radius: 53, damage: 50 },
  {
    ...GRANATE,
    name: 'Ananas-Trio',
    familie: 'Ananas',
    stufe: 2,
    bounces: 4,
    radius: 33,
    damage: 25,
    bausteine: bruch(3, 8192, { behalten: 1, hoch: 10240, radius: 33, abprall: 2 }),
  },
  {
    ...GRANATE,
    name: 'Obstsalat',
    familie: 'Ananas',
    stufe: 3,
    bounces: 4,
    radius: 33,
    damage: 20,
    bausteine: bruch(5, 10240, { behalten: 1, hoch: 10240, radius: 33, abprall: 2 }),
  },

  // Familie Bruchpilot: bricht beim Aufprall in Teile, die seitlich wegfliegen (keine eigene Explosion)
  {
    ...BASIS,
    name: 'Bruchpilot',
    familie: 'Bruchpilot',
    radius: 40,
    damage: 20,
    bausteine: bruch(2, 10240),
  },
  {
    ...BASIS,
    name: 'Doppelbruch',
    familie: 'Bruchpilot',
    stufe: 2,
    radius: 33,
    damage: 18,
    bausteine: bruch(4, 12288),
  },
  {
    ...BASIS,
    name: 'Scherbenhaufen',
    familie: 'Bruchpilot',
    stufe: 3,
    radius: 26,
    damage: 15,
    bausteine: bruch(9, 14336),
  },
  // 2 -> 4 -> 8: Die Teile brechen noch zweimal erneut, erst die 8 letzten explodieren
  {
    ...BASIS,
    name: 'Kettenreaktion',
    familie: 'Bruchpilot',
    stufe: 4,
    radius: 26,
    damage: 18,
    bausteine: bruch(2, 9216, { stufen: 3, hoch: 9216, wellen: 1 }),
  },

  // Familie Stachelbeere (nur Stufe I): zerfällt kurz vor dem Aufprall in 12 Stacheln
  {
    ...BASIS,
    name: 'Stachelbeere',
    familie: 'Stachelbeere',
    radius: 20,
    damage: 10,
    bausteine: [
      {
        art: 'aufteilen',
        wann: 'boden',
        hoehe: 50,
        teile: 12,
        verteilung: 'fortsetzen',
        tempo: 12288,
      },
    ],
  },

  // Familie Kullerkeks: rollt nach dem Aufprall in Flugrichtung, explodiert bei Panzerkontakt oder am Ende
  {
    ...BASIS,
    name: 'Kullerkeks',
    familie: 'Kullerkeks',
    radius: 20,
    damage: 20,
    bausteine: roll(240),
  },
  {
    ...BASIS,
    name: 'Dampfwalze',
    familie: 'Kullerkeks',
    stufe: 2,
    radius: 40,
    damage: 40,
    bausteine: roll(140),
  },
  // wächst beim Rollen von 5 auf 48 Schaden
  {
    ...BASIS,
    name: 'Schneeball',
    familie: 'Kullerkeks',
    stufe: 3,
    radius: 33,
    damage: 48,
    bausteine: roll(320, { schadenStart: 5, radiusStart: 13 }),
  },

  // Familie Rückwärtsrolle: wie Kullerkeks, rollt aber gegen die Flugrichtung
  {
    ...BASIS,
    name: 'Rückwärtsrolle',
    familie: 'Rückwärtsrolle',
    radius: 20,
    damage: 20,
    bausteine: roll(240, { rueckwaerts: 1 }),
  },
  {
    ...BASIS,
    name: 'Schwere Rückwärtsrolle',
    familie: 'Rückwärtsrolle',
    stufe: 2,
    radius: 33,
    damage: 40,
    bausteine: roll(140, { rueckwaerts: 1 }),
  },
  {
    ...BASIS,
    name: 'Rückwärts-Schneeball',
    familie: 'Rückwärtsrolle',
    stufe: 3,
    radius: 33,
    damage: 48,
    bausteine: roll(320, { rueckwaerts: 1, schadenStart: 5, radiusStart: 1 }),
  },

  // Familie Bananenschale: teilt sich kurz vor dem Boden in Frucht und Schale; die Schale rutscht weiter.
  // Gelände bleibt heil. Das Geschoss selbst trägt die Werte der Frucht.
  {
    ...BASIS,
    name: 'Bananenschale',
    familie: 'Bananenschale',
    terrain: 'none',
    radius: 20,
    damage: 45,
    bausteine: [
      {
        art: 'aufteilen',
        wann: 'boden',
        hoehe: 30,
        teile: 1,
        schalen: 1,
        verteilung: 'fortsetzen',
        tempo: 1024,
        schalenSchaden: 15,
        schalenRadius: 46,
      },
      { art: 'rutschen', reibung: 8 },
    ],
  },
  {
    ...BASIS,
    name: 'Bananensplit',
    familie: 'Bananenschale',
    stufe: 2,
    terrain: 'none',
    radius: 20,
    damage: 25,
    bausteine: [
      {
        art: 'aufteilen',
        wann: 'boden',
        hoehe: 30,
        teile: 2,
        schalen: 2,
        verteilung: 'fortsetzen',
        tempo: 2048,
        schalenSchaden: 10,
        schalenRadius: 46,
      },
      { art: 'rutschen', reibung: 8 },
    ],
  },
  // fünf Bananen, keine Schalen
  {
    ...BASIS,
    name: 'Bananenstaude',
    familie: 'Bananenschale',
    stufe: 3,
    terrain: 'none',
    radius: 20,
    damage: 15,
    bausteine: [
      {
        art: 'aufteilen',
        wann: 'boden',
        hoehe: 45,
        teile: 5,
        schalen: 5,
        verteilung: 'fortsetzen',
        tempo: 3072,
        schalenSchaden: 5,
        schalenRadius: 33,
      },
    ],
  },

  // Familie Glühwürmchen: Funkenregen am Einschlag, zufällige Trefferzahl; radius/damage gelten je Funke
  {
    ...BASIS,
    name: 'Glühwürmchen',
    familie: 'Glühwürmchen',
    terrain: 'none',
    radius: 4,
    damage: 5,
    bausteine: [{ art: 'funken', anzahl: 15, flaeche: 40, takt: 2 }],
  },
  {
    ...BASIS,
    name: 'Wunderkerze',
    familie: 'Glühwürmchen',
    stufe: 2,
    terrain: 'none',
    radius: 7,
    damage: 7,
    bausteine: [{ art: 'funken', anzahl: 17, flaeche: 55, takt: 2 }],
  },
  {
    ...BASIS,
    name: 'Knisterknall',
    familie: 'Glühwürmchen',
    stufe: 3,
    terrain: 'none',
    radius: 9,
    damage: 9,
    bausteine: [{ art: 'funken', anzahl: 19, flaeche: 70, takt: 2 }],
  },

  // Familie Hüpfburg: springt und explodiert bei jedem Aufprall (Höchstschaden 90, 140, 180)
  {
    ...BASIS,
    name: 'Hüpfburg',
    familie: 'Hüpfburg',
    radius: 40,
    damage: 10,
    bausteine: [{ art: 'springen', spruenge: 9 }],
  },
  {
    ...BASIS,
    name: 'Doppelhüpfburg',
    familie: 'Hüpfburg',
    stufe: 2,
    count: 2,
    spread: 100,
    radius: 37,
    damage: 10,
    bausteine: [{ art: 'springen', spruenge: 7 }],
  },
  {
    ...BASIS,
    name: 'Hüpfburg-Festival',
    familie: 'Hüpfburg',
    stufe: 3,
    count: 3,
    spread: 100,
    radius: 33,
    damage: 10,
    bausteine: [{ art: 'springen', spruenge: 6 }],
  },
];

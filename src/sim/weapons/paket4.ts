/**
 * Waffen, Paket 4 (Schritt 2.7): Sonderfälle. Werte aus dem Design-Dokument, Abschnitt Waffen;
 * die Radien sind eigene Werte nach der Faustregel „viele kleine Projektile, kleiner Radius“.
 * Alles Besondere steckt in den Bausteinen (sim/bausteine/paket4.ts). Bei Waffen, deren normale
 * Explosion ein Baustein ersetzt, bedeuten damage und radius die Werte je Flamme, Explosion
 * oder Kugel. Sprengwaffe (blastOnTank) ist hier keine: Die Explosionen sitzen in Effekten.
 */
import { BASIS, type WaffenDaten } from './typ';

export const PAKET4: WaffenDaten[] = [
  // Funke: Flammen mit Streuung, die im selben Zug mehrmals brennen; Gelände bleibt heil
  {
    ...BASIS,
    name: 'Funke',
    familie: 'Funke',
    stufe: 1,
    terrain: 'none',
    radius: 6,
    damage: 1,
    bausteine: [{ art: 'flammen', anzahl: 12, streuung: 80, brennen: 3, takt: 20 }],
  },
  {
    ...BASIS,
    name: 'Lagerfeuer',
    familie: 'Funke',
    stufe: 2,
    terrain: 'none',
    radius: 8,
    damage: 2,
    bausteine: [{ art: 'flammen', anzahl: 15, streuung: 45, brennen: 2, takt: 24 }],
  },
  {
    ...BASIS,
    name: 'Fegefeuer',
    familie: 'Funke',
    stufe: 3,
    terrain: 'none',
    radius: 9,
    damage: 2,
    bausteine: [{ art: 'flammen', anzahl: 15, streuung: 110, brennen: 3, takt: 24 }],
  },

  // Horizont: Explosionen waagerecht vom Einschlag aus
  {
    ...BASIS,
    name: 'Horizont',
    familie: 'Horizont',
    stufe: 1,
    radius: 13,
    damage: 10,
    bausteine: [{ art: 'waagerecht', modus: 'kette', n: 5, abstand: 14, takt: 3 }],
  },
  {
    ...BASIS,
    name: 'Kehrbesen',
    familie: 'Horizont',
    stufe: 2,
    terrain: 'none',
    radius: 8,
    damage: 30,
    bausteine: [{ art: 'waagerecht', modus: 'strahl', tempo: 10 }],
  },

  // Gänseblümchen: Explosionen im Kreis um den Einschlag
  {
    ...BASIS,
    name: 'Gänseblümchen',
    familie: 'Gänseblümchen',
    stufe: 1,
    radius: 26,
    damage: 15,
    bausteine: [{ art: 'kreis', n: 8, abstand: 24, takt: 3 }],
  },
  {
    ...BASIS,
    name: 'Blumenstrauß',
    familie: 'Gänseblümchen',
    stufe: 2,
    radius: 13,
    damage: 10,
    bausteine: [
      { art: 'kreis', n: 8, abstand: 22, takt: 3 },
      { art: 'kreis', n: 8, abstand: 44, takt: 3, start: 30, radius: 33, schaden: 12 },
    ],
  },

  // Rüttelplatte: Beben trifft alle Gegner und ebnet das Gelände ein (Wirkung im Baustein)
  {
    ...BASIS,
    name: 'Rüttelplatte',
    familie: 'Rüttelplatte',
    stufe: 1,
    terrain: 'none',
    radius: 0,
    damage: 10,
    sofort: true,
    bausteine: [{ art: 'beben', dauer: 36, takt: 3, weite: 10, schritt: 2 }],
  },
  {
    ...BASIS,
    name: 'Großes Rütteln',
    familie: 'Rüttelplatte',
    stufe: 2,
    terrain: 'none',
    radius: 0,
    damage: 15,
    sofort: true,
    bausteine: [{ art: 'beben', dauer: 60, takt: 3, weite: 16, schritt: 3 }],
  },

  // Blindschleiche: Schlange, die zufällig kriecht und immer wieder explodiert
  {
    ...BASIS,
    name: 'Blindschleiche',
    familie: 'Blindschleiche',
    stufe: 1,
    radius: 20,
    damage: 15,
    bausteine: [{ art: 'schlange', n: 10, takt: 8, schritt: 13, senkrecht: 10 }],
  },
  {
    ...BASIS,
    name: 'Würgeschlange',
    familie: 'Blindschleiche',
    stufe: 2,
    radius: 26,
    damage: 25,
    bausteine: [{ art: 'schlange', n: 10, takt: 8, schritt: 19, senkrecht: 35 }],
  },
  {
    ...BASIS,
    name: 'Königskobra',
    familie: 'Blindschleiche',
    stufe: 3,
    radius: 26,
    damage: 35,
    bausteine: [{ art: 'schlange', n: 10, takt: 8, schritt: 25, senkrecht: 15 }],
  },

  // Reißverschluss: Energiekugeln pendeln am Boden und treffen bei jedem Kontakt
  {
    ...BASIS,
    name: 'Reißverschluss',
    familie: 'Reißverschluss',
    stufe: 1,
    terrain: 'none',
    radius: 8,
    damage: 4,
    bausteine: [{ art: 'pendeln', kugeln: 1, reichweite: 73, tempo: 5, dauer: 220 }],
  },
  {
    ...BASIS,
    name: 'Doppelzipp',
    familie: 'Reißverschluss',
    stufe: 2,
    terrain: 'none',
    radius: 8,
    damage: 2,
    bausteine: [{ art: 'pendeln', kugeln: 2, reichweite: 99, tempo: 6, dauer: 250 }],
  },
  {
    ...BASIS,
    name: 'Zipperlein-Quartett',
    familie: 'Reißverschluss',
    stufe: 3,
    terrain: 'none',
    radius: 8,
    damage: 2,
    bausteine: [
      { art: 'pendeln', kugeln: 2, reichweite: 99, tempo: 6, dauer: 250 },
      { art: 'pendeln', kugeln: 2, reichweite: 105, tempo: 3, dauer: 250, schaden: 1 },
    ],
  },

  // Schmied: ein wütendes Männchen, mit jeder Stufe schlimmer (Familie laut Design: Schmied)
  {
    ...BASIS,
    name: 'Garle',
    familie: 'Schmied',
    stufe: 1,
    radius: 16,
    damage: 40,
    bausteine: [{ art: 'maennchen' }],
  },
  {
    ...BASIS,
    name: 'Fischtonne',
    familie: 'Schmied',
    stufe: 2,
    radius: 16,
    damage: 40,
    bausteine: [
      { art: 'maennchen' },
      { art: 'gestankwolke', schaden: 5, takte: 3, takt: 15, radius: 44 },
    ],
  },
  {
    ...BASIS,
    name: 'Schmiedholdt',
    familie: 'Schmied',
    stufe: 3,
    radius: 16,
    damage: 40,
    bausteine: [
      { art: 'maennchen' },
      { art: 'gestankwolke', schaden: 5, takte: 3, takt: 15, radius: 44 },
      { art: 'ambossfall', schaden: 40, radius: 22, verzoegerung: 60 },
    ],
  },
];

/**
 * Waffen, Paket 3 (Schritt 2.6): Graben, Untergrund, Leuchtsignal.
 * Schaden und Geländewirkung aus dem Design-Dokument, Radien nach der Faustregel „je mehr und
 * kleiner die Projektile, desto kleiner der Radius“. Dazu die noch fehlenden Stufen fremder
 * Familien: Ananasregen (Ananas IV), Kakteenhagel (Stachelbeere II), Maulwurfsauge und
 * Spürnase (Adlerauge II und III).
 *
 * Sprengwaffe (blastOnTank) ist nur der Ananasregen (Teil der Ananas-Reihe). Alles andere macht
 * am Panzer nur Schaden; das gilt auch für Graben und Explosionen im Boden: Trifft der Schuss
 * direkt einen Panzer, gibt es dort Schaden, aber keinen Krater. Bausteine und ihre Werte:
 * sim/bausteine/*.ts (graben, untergrund, wuehlen, anhalten, leuchtsignal, spuernase, durchschuss).
 */
import { BASIS, type BausteinRef, type WaffenDaten } from './typ';

/** Ananasregen: Granaten, Sprengwaffe wie die ganze Ananas-Reihe. */
const GRANATE = { ...BASIS, blastOnTank: true };

/** Die Maulwurf-Reihe: gräbt an einer Stelle (Takt in Ticks, tiefer in Pixeln je Explosion). */
const graben = (n: number, takt: number, tiefer: number, streu = 0): BausteinRef[] => [
  { art: 'graben', n, takt, tiefer, streu },
];

/** Wühlmaus: fliegt durch den Boden, auftrieb in 1/4096 Pixel pro Tick². */
const wuehl = (auftrieb = 1200): BausteinRef[] => [{ art: 'wuehlen', auftrieb }];

/** Luftpost: Bomben vom Himmel nach der Markierung. */
const luft = (extra: Partial<BausteinRef>): BausteinRef[] => [
  { art: 'leuchtsignal', angriff: 'oben', ...extra },
];

export const PAKET3: WaffenDaten[] = [
  // Familie Ananas, Stufe IV: Leuchtsignal, 14 kleine Granaten und eine große fallen vom Himmel
  {
    ...GRANATE,
    name: 'Ananasregen',
    familie: 'Ananas',
    stufe: 4,
    radius: 20,
    damage: 8,
    bausteine: luft({
      n: 14,
      abstand: 22,
      takt: 3,
      kleinHeil: 1,
      gross: 1,
      grossSchaden: 50,
      grossRadius: 79,
    }),
  },

  // Familie Stachelbeere, Stufe II: 4 Kakteen fallen und zerfallen kurz vor dem Boden in je 6 Stacheln
  {
    ...BASIS,
    name: 'Kakteenhagel',
    familie: 'Stachelbeere',
    stufe: 2,
    radius: 20,
    damage: 10,
    bausteine: [
      {
        art: 'aufteilen',
        wann: 'boden',
        hoehe: 50,
        teile: 6,
        verteilung: 'fortsetzen',
        tempo: 20480,
      },
      { art: 'leuchtsignal', angriff: 'oben', n: 4, abstand: 70, takt: 6 },
    ],
  },

  // Familie Adlerauge, Stufen II und III
  // Maulwurfsauge: wie das Adlerauge, aber durch den Boden hindurch
  {
    ...BASIS,
    name: 'Maulwurfsauge',
    familie: 'Adlerauge',
    stufe: 2,
    terrain: 'none',
    radius: 5,
    damage: 48,
    damageFar: 120,
    bausteine: [{ art: 'durchschuss' }],
  },
  // Spürnase: 10 harmlose Suchprojektile, 5 im Fächer von je 2° und 5 mit je 3 % mehr Kraft;
  // der echte Schuss folgt dem Treffer
  {
    ...BASIS,
    name: 'Spürnase',
    familie: 'Adlerauge',
    stufe: 3,
    count: 10,
    spread: 20,
    kraftAb: 5,
    kraftSpread: 30,
    terrain: 'none',
    radius: 5,
    damage: 40,
    damageFar: 100,
    bausteine: [{ art: 'spuernase' }],
  },

  // Familie Maulwurf: springt mehrfach hoch und explodiert jedes Mal an derselben Stelle
  {
    ...BASIS,
    name: 'Maulwurf',
    familie: 'Maulwurf',
    radius: 33,
    damage: 12,
    bausteine: graben(5, 14, 5),
  },
  {
    ...BASIS,
    name: 'Großmaulwurf',
    familie: 'Maulwurf',
    stufe: 2,
    radius: 40,
    damage: 18,
    bausteine: graben(4, 16, 7),
  },
  // 12 Maulwürfe im Fächer, jeder springt nach jeder Explosion bis 24 Pixel zur Seite
  {
    ...BASIS,
    name: 'Baggersee',
    familie: 'Maulwurf',
    stufe: 3,
    count: 12,
    spread: 12,
    radius: 26,
    damage: 6,
    bausteine: graben(4, 14, 0, 38),
  },

  // Familie Erdloch: Explosionen im Boden rund um den Einschlag
  {
    ...BASIS,
    name: 'Erdloch',
    familie: 'Erdloch',
    radius: 13,
    damage: 30,
    bausteine: [
      {
        art: 'untergrund',
        modus: 'reihe',
        n: 4,
        abstand: 18,
        tiefe: 10,
        takt: 4,
        durchgaenge: 3,
      },
    ],
  },
  {
    ...BASIS,
    name: 'Bodenfalle',
    familie: 'Erdloch',
    stufe: 2,
    radius: 40,
    damage: 10,
    bausteine: [{ art: 'untergrund', modus: 'zufall', n: 12, streu: 70, tiefe: 30, takt: 3 }],
  },
  {
    ...BASIS,
    name: 'Kraterfeld',
    familie: 'Erdloch',
    stufe: 3,
    radius: 53,
    damage: 10,
    bausteine: [{ art: 'untergrund', modus: 'zufall', n: 15, streu: 110, tiefe: 40, takt: 3 }],
  },

  // Familie Wühlmaus: durch die Luft, dann unterirdisch weiter mit umgekehrter Schwerkraft
  { ...BASIS, name: 'Wühlmaus', familie: 'Wühlmaus', radius: 53, damage: 30, bausteine: wuehl() },
  {
    ...BASIS,
    name: 'Torpedoschwarm',
    familie: 'Wühlmaus',
    stufe: 2,
    count: 9,
    spread: 15,
    radius: 40,
    damage: 11,
    bausteine: wuehl(),
  },
  // Leuchtsignal: 9 Wühlmäuse steigen unter der Markierung aus dem Boden auf
  {
    ...BASIS,
    name: 'Untergrundbewegung',
    familie: 'Wühlmaus',
    stufe: 3,
    radius: 33,
    damage: 20,
    bausteine: [
      { art: 'wuehlen', aktiv: 0 },
      { art: 'leuchtsignal', angriff: 'unten', n: 9, abstand: 20, takt: 2, tiefe: 60 },
    ],
  },
  {
    ...BASIS,
    name: 'Riesenwühler',
    familie: 'Wühlmaus',
    stufe: 4,
    radius: 99,
    damage: 60,
    bausteine: wuehl(),
  },

  // Familie Luftpost: Leuchtsignal, Bomben fallen von oben
  {
    ...BASIS,
    name: 'Luftpost',
    familie: 'Luftpost',
    radius: 33,
    damage: 20,
    bausteine: luft({ n: 3, abstand: 16, takt: 4 }),
  },
  {
    ...BASIS,
    name: 'Hubschrauberpost',
    familie: 'Luftpost',
    stufe: 2,
    radius: 20,
    damage: 20,
    bausteine: luft({ n: 9, abstand: 30, takt: 3 }),
  },
  {
    ...BASIS,
    name: 'Bombenpost',
    familie: 'Luftpost',
    stufe: 3,
    radius: 33,
    damage: 30,
    bausteine: luft({ n: 3, abstand: 22, takt: 4 }),
  },
  // nacheinander Mitte, links, rechts; große Krater
  {
    ...BASIS,
    name: 'Donnergrollen',
    familie: 'Luftpost',
    stufe: 4,
    radius: 92,
    damage: 25,
    bausteine: luft({ n: 3, abstand: 75, takt: 20, ordnung: 'mitte' }),
  },

  // Familie Amboss: hält über dem Gegner an und fällt auf ihn
  {
    ...BASIS,
    name: 'Amboss',
    familie: 'Amboss',
    radius: 33,
    damage: 25,
    bausteine: [{ art: 'anhalten', von: 'oben', halt: 30, fall: 32768 }],
  },
  // kommt von unten: taucht ein, fliegt unter dem Gegner an, hält dort und stößt nach oben durch
  {
    ...BASIS,
    name: 'Bodenstoß',
    familie: 'Amboss',
    stufe: 2,
    radius: 33,
    damage: 35,
    bausteine: [
      { art: 'wuehlen', auftrieb: 800 },
      { art: 'anhalten', von: 'unten', halt: 20, fall: 12288 },
    ],
  },
];

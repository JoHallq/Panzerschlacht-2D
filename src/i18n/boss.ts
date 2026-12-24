/** Texte der Boss-Panzer (Etappe 4, Welle 3): Namen, Sonderregeln, Schriftzüge, Leiste. */
import type { BossArt } from '../sim/bossTypen';

export const BOSS_TEXTE = {
  /** Name des Bosses: über dem Panzer, in der Leiste, in Zugansage und Ergebnis. */
  name: {
    koloss: 'SANDKOLOSS',
    frost: 'FROSTRIESE',
    lava: 'LAVAFÜRST',
    krater: 'KRATERKÖNIG',
    nacht: 'NACHTMAHR',
  } satisfies Record<BossArt, string>,
  /** Die Sonderregel in einer Zeile (Missionskarte und Auftritt). */
  regel: {
    koloss:
      'Sein Schild fängt alles ab. Geknackt kehrt er nach ein paar Zügen halb so stark zurück.',
    frost: 'Seine Treffer vereisen dich: im nächsten Zug hast du nur halben Treibstoff.',
    lava: 'Unter halben Leben gerät er in Wut: mehr Schaden und ein Zusatzzug.',
    krater: 'Nach jedem zweiten Zug springt er an eine andere Stelle.',
    nacht: 'Er heilt sich um die Hälfte des Schadens, den er dir zufügt.',
  } satisfies Record<BossArt, string>,
  /** Kurze Fassung der Regel für die Missionskarte. */
  regelKurz: {
    koloss: 'SCHILD MUSS ERST GEKNACKT WERDEN',
    frost: 'TREFFER HALBIEREN DEINEN TREIBSTOFF',
    lava: 'WUT UNTER HALBEN LEBEN',
    krater: 'SPRINGT NACH JEDEM 2. ZUG',
    nacht: 'HEILT SICH MIT DEINEM SCHADEN',
  } satisfies Record<BossArt, string>,
  boss: 'BOSS',
  sonderregel: 'SONDERREGEL',
  /** Zeile auf der Missionskarte. */
  werte: (leben: number, schild: number): string => `LEBEN ${leben}  ·  SCHILD ${schild}`,
  /** Schriftzüge bei Ereignissen. */
  schrift: {
    schildWeg: 'SCHILD GEKNACKT!',
    schildDa: 'SCHILD IST ZURÜCK!',
    wut: 'WUT!',
    frost: 'VEREIST!',
    sprung: 'SPRUNG!',
    heilung: 'ER HEILT SICH',
  },
  /** Boss-Leiste. */
  leiste: {
    leben: 'LEBEN',
    schild: 'SCHILD',
    wut: 'WUT',
    schildKommt: (n: number): string =>
      n === 1 ? 'SCHILD KOMMT IN 1 ZUG' : `SCHILD KOMMT IN ${n} ZÜGEN`,
  },
  /** Auftritt zu Beginn der Mission. */
  auftritt: 'BOSSKAMPF',
} as const;

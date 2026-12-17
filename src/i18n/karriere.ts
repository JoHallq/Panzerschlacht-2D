/** Texte der Karriere (4.6): Weltkarte, Missionskarte, Ergebnis und Tutorial. */
export const KARRIERE_TEXTE = {
  titel: 'KARRIERE',
  zurueck: 'ZURÜCK',
  starten: 'STARTEN',
  weiter: 'WEITER',
  gesperrt: (n: number): string => `${n} ★ NÖTIG`,
  gebietSterne: (n: number, max: number): string => `${n} / ${max} ★`,
  muenzen: 'MÜNZEN',
  /** Sterne-Ziele auf der Missionskarte. */
  ziele: {
    eins: 'GEWINNEN',
    zwei: 'GEWINNEN MIT MINDESTENS HALBEN LEBEN',
    drei: (runden: number): string => `GEWINNEN IN HÖCHSTENS ${runden} RUNDEN`,
    zweiPunkte: 'GEWINNEN MIT 1,5-FACHEN PUNKTEN DES BESTEN GEGNERS',
    dreiPunkte: 'GEWINNEN MIT 2-FACHEN PUNKTEN DES BESTEN GEGNERS',
  },
  belohnung: (m: number): string => `+${m}`,
  /** Ergebnis-Bildschirm. */
  ergebnis: {
    mission: 'MISSION',
    neu: 'NEU',
    keine: 'KEIN STERN',
    muenzen: (n: number): string => `+${n} MÜNZEN`,
    keineMuenzen: 'KEINE NEUEN MÜNZEN',
    bisher: (n: number): string => `BESTER VERSUCH: ${n} ★`,
  },
  /** Hinweise im Tutorial: Titel und Text je Schritt. */
  tutorial: {
    kopf: (nr: number, von: number): string => `TUTORIAL ${nr}/${von}`,
    ende: 'Du kannst jederzeit einfach spielen. Viel Erfolg!',
    zielen: {
      titel: 'ZIELEN',
      text: 'Zieh mit der Maus im Kreis um deinen Panzer oder drück ← / →, um das Rohr zu drehen.',
    },
    kraft: {
      titel: 'KRAFT',
      text: 'Je weiter die Maus vom Panzer weg ist, desto stärker der Schuss. Auch ↑ / ↓ ändern die Kraft.',
    },
    feuer: {
      titel: 'FEUER',
      text: 'Drück die Leertaste oder den roten Feuer-Knopf unten rechts.',
    },
    waffe: {
      titel: 'WAFFE WECHSELN',
      text: 'Wähle mit Q / E, den Zifferntasten oder dem Knopf WAFFE eine andere Waffe.',
    },
    fahren: {
      titel: 'FAHREN',
      text: 'Mit A / D fährst du ein Stück. Der Treibstoff ist begrenzt, ein Standortwechsel lohnt sich oft.',
    },
    wind: {
      titel: 'WIND',
      text: 'Oben links steht der Wind. Hier weht er nicht, in späteren Missionen schiebt er deine Schüsse.',
    },
  },
} as const;

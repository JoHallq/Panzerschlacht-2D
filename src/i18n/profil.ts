/** Texte für Profil-Bildschirm, Home-Anzeige und Fortschritt im Ergebnis (Etappe 4). */
export const PROFIL_TEXTE = {
  level: 'LEVEL',
  xp: 'XP',
  muenzen: 'MÜNZEN',
  prestige: 'PRESTIGE-PUNKTE',
  naechstes: (n: number) => `NOCH ${n} XP BIS ZUM NÄCHSTEN LEVEL`,
  kopieren: 'CODE KOPIEREN',
  einfuegen: 'CODE EINFÜGEN',
  zurueck: 'ZURÜCK',
  tasteEsc: 'ESC',
  /** Zeilen unten im Kasten (560 breit). */
  hinweis: ['MIT DEM CODE KANNST DU DEIN PROFIL SICHERN', 'ODER AUF EIN ANDERES GERÄT MITNEHMEN'],
  kopiert: 'CODE KOPIERT',
  codeZeigen: 'KOPIEREN GING NICHT: CODE MARKIEREN UND KOPIEREN',
  eingefuegt: 'PROFIL ERSETZT',
  ungueltig: 'CODE UNGÜLTIG, NICHTS GEÄNDERT',
  promptText: 'Profil-Code hier einfügen:',
  ersetzenFrage: 'DEIN AKTUELLES PROFIL WIRD ERSETZT',
  ersetzenZu: (name: string, level: number, muenzen: number) =>
    `${name}: LEVEL ${level}, ${muenzen} MÜNZEN`,
  ja: 'JA, ERSETZEN',
  nein: 'ABBRECHEN',
  // Ergebnis-Bildschirm
  plusXp: (n: number) => `+${n} XP`,
  plusMuenzen: (n: number) => `+${n} MÜNZEN`,
  waffenXp: 'WAFFEN-XP',
  neu: 'NEU',
  levelUp: 'LEVEL UP',
  levelWechsel: (von: number, nach: number) => `LEVEL ${von} ▸ ${nach}`,
  trainingKeine: 'IM TRAINING GIBT ES WEDER XP NOCH MÜNZEN',
} as const;

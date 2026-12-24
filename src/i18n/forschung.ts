/** Texte des Bildschirms „Forschung“ (Waffen freischalten und ausschließen, 4.3). */
export const FORSCHUNG_TEXTE = {
  seite: (n: number, von: number): string => `SEITE ${n}/${von}`,
  ausschliessen: 'AUSSCHLIESSEN',
  ausAn: 'AUSSCHLIESSEN: AN',
  ausAus: 'AUSSCHLIESSEN: AUS',
  pool: (n: number, abzug: number, raus: number, max: number): string =>
    `IM POOL: ${n} WAFFEN · XP −${abzug} % · KOMPLETT RAUS: ${raus}/${max}`,
  suchen: 'WAFFE SUCHEN',
  suchePrompt: 'Waffe suchen:',
  nichtsGefunden: 'KEINE WAFFE GEFUNDEN',
  raus: 'KOMPLETT RAUS',
  frei: 'FREI',
  ausgeschlossen: 'AUSGESCHLOSSEN',
  gesperrt: 'GESPERRT',
  kaufen: (preis: number): string => `KAUFEN ${preis} ●`,
  fortschritt: (xp: number, ziel: number, preis: number): string => `${xp}/${ziel} · ${preis} ●`,
  familieXp: (xp: number): string => `${xp} XP`,
  stufen: ['I', 'II', 'III', 'IV'],
  frage: (preis: number): string => `FÜR ${preis} MÜNZEN FREISCHALTEN?`,
  ja: 'KAUFEN',
  nein: 'ABBRECHEN',
  zuTeuer: 'NICHT GENUG MÜNZEN',
  reihenfolge: 'ERST DIE VORHERIGE STUFE FREISCHALTEN',
  hoechstensRaus: (n: number): string =>
    `HÖCHSTENS ${n} WAFFEN DÜRFEN KOMPLETT RAUS, HIER MUSS EINE STUFE BLEIBEN`,
} as const;

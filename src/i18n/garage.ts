/** Texte der Garage (Aussehen des Panzers, 4.5). Die Listen sind so lang wie in render/aussehen.ts. */
export const GARAGE_TEXTE = {
  titel: 'GARAGE',
  knopfHome: 'GARAGE',
  tasteHome: 'G',
  zurueck: 'ZURÜCK',
  hinweis: '↑ ↓ ZEILE   ← → ÄNDERN   ESC ZURÜCK',
  teamHinweis: 'Im Team-Spiel zeigen Streifen und Rohrspitze weiter dein Team.',
  zeilen: {
    farbe: 'FARBE',
    rumpf: 'RUMPF',
    rohr: 'ROHR',
    spur: 'SPUR',
  },
  farben: ['TEAMFARBE', 'OLIV', 'SAND', 'STAHL', 'ORANGE', 'VIOLETT', 'GRÜN', 'ANTHRAZIT'],
  rumpf: ['STANDARD', 'KEIL', 'KASTEN', 'JÄGER'],
  rohr: ['STANDARD', 'KURZ', 'LANG MIT BREMSE', 'DOPPEL'],
  spur: ['KEINE', 'STRICHE', 'PUNKTE', 'ZICKZACK'],
} as const;

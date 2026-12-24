/**
 * Schrift und Farben der Oberfläche (Menüs, Knöpfe, Anzeigen im Match). Seit 24.12. ohne Neon:
 * ruhige Blautöne und einfache Kästen. Neon (neon.ts) gibt es nur noch für Spielobjekte.
 */
export const SCHRIFT = '"Exo 2", system-ui, -apple-system, "Segoe UI", sans-serif';

export const UI = {
  /** Beschriftungen und Rahmen. */
  akzent: '#8fc4ee',
  /** Nicht gewählte Einträge. */
  matt: '#5b8fbd',
  hell: '#eaf4fd',
  rot: '#e2687a',
  gelb: '#e9c66b',
  gruen: '#7ecb9c',
  violett: '#a59be0',
} as const;

/** Die Schrift vor dem ersten Bild laden; ohne sie zeichnet der Canvas mit der Systemschrift. */
export function ladeSchrift(): Promise<unknown> {
  const geladen = Promise.all(['600', '800'].map((g) => document.fonts.load(`${g} 20px "Exo 2"`)));
  // bei schlechtem Netz nicht ewig auf die Schrift warten
  return Promise.race([geladen, new Promise((fertig) => setTimeout(fertig, 1500))]);
}

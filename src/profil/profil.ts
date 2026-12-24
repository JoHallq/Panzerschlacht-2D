/**
 * Spielerprofil (Etappe 4): alles, was über Matches hinweg bleibt. Liegt im Browser (localStorage)
 * und lässt sich als Code exportieren und importieren (4.1). Außerhalb der Simulation: Was davon
 * ins Match wirkt (Tech-Tree-Boni, eigener Waffen-Pool, Aussehen), geht als Teil der Startdaten
 * hinein, damit online alle dasselbe rechnen.
 *
 * Grundgerüst vom Hauptagenten (11.12.). Zuständig in Welle 1:
 * - A (Profil und Fortschritt): Speichern, Laden, Export/Import, XP, Münzen, Level.
 * - B (Tech-Tree): Feld techtree und seine Wirkung.
 * - C (Garage): Feld aussehen.
 * Neue Felder immer in neuesProfil() und bereinigeProfil() mitpflegen.
 */

/** Version des gespeicherten Profils; bei neuen Feldern erhöhen und in bereinigeProfil migrieren. */
export const PROFIL_VERSION = 1;

/** Punkte je Tech-Tree-Ast (0 bis 25: 3 × 6 Knotenpunkte plus Spezials 2, 2, 3). */
export interface TechTreePunkte {
  chassis: number;
  ketten: number;
  waffe: number;
}

/** Aussehen des Panzers aus der Garage (Indizes in die Listen der Garage). */
export interface Aussehen {
  farbe: number;
  rumpf: number;
  rohr: number;
  spur: number;
}

export interface Profil {
  version: number;
  name: string;
  /** Panzer-XP insgesamt (das Level ergibt sich daraus). */
  xp: number;
  muenzen: number;
  /** Waffen-XP je Waffen-id. */
  waffenXp: Record<number, number>;
  /** Freigeschaltete Waffen-ids (Forschung, Welle 2); leer = Grundbestand. */
  freigeschaltet: number[];
  /** Vom Ziehen ausgeschlossene Waffen-ids (Waffen-Tab, Welle 2). */
  ausgeschlossen: number[];
  techtree: TechTreePunkte;
  aussehen: Aussehen;
  /** Karriere (4.6): Missions-id → beste Sterne (1 bis 3); fehlt eine Mission, wurde sie nie gewonnen. */
  karriere: Record<string, number>;
}

export function neuesProfil(): Profil {
  return {
    version: PROFIL_VERSION,
    name: 'SPIELER',
    xp: 0,
    muenzen: 0,
    waffenXp: {},
    freigeschaltet: [],
    ausgeschlossen: [],
    techtree: { chassis: 0, ketten: 0, waffe: 0 },
    aussehen: { farbe: 0, rumpf: 0, rohr: 0, spur: 0 },
    karriere: {},
  };
}

function ganz(x: unknown, min: number, max: number, sonst: number): number {
  return typeof x === 'number' && Number.isInteger(x) && x >= min && x <= max ? x : sonst;
}

/** Macht aus beliebigen (alten, kaputten, fremden) Daten ein gültiges Profil. */
export function bereinigeProfil(roh: unknown): Profil {
  const p = neuesProfil();
  if (typeof roh !== 'object' || roh === null) return p;
  const r = roh as Partial<Record<keyof Profil, unknown>>;
  if (typeof r.name === 'string' && r.name.trim()) p.name = r.name.slice(0, 12);
  p.xp = ganz(r.xp, 0, 1e9, 0);
  p.muenzen = ganz(r.muenzen, 0, 1e9, 0);
  if (typeof r.waffenXp === 'object' && r.waffenXp !== null) {
    for (const [k, v] of Object.entries(r.waffenXp)) {
      const id = Number(k);
      if (Number.isInteger(id) && id >= 0) p.waffenXp[id] = ganz(v, 0, 1e9, 0);
    }
  }
  const ids = (x: unknown): number[] =>
    Array.isArray(x) ? [...new Set(x.filter((i) => ganz(i, 0, 9999, -1) >= 0) as number[])] : [];
  p.freigeschaltet = ids(r.freigeschaltet);
  p.ausgeschlossen = ids(r.ausgeschlossen);
  const t = (r.techtree ?? {}) as Partial<TechTreePunkte>;
  p.techtree = {
    chassis: ganz(t.chassis, 0, 25, 0),
    ketten: ganz(t.ketten, 0, 25, 0),
    waffe: ganz(t.waffe, 0, 25, 0),
  };
  const a = (r.aussehen ?? {}) as Partial<Aussehen>;
  p.aussehen = {
    farbe: ganz(a.farbe, 0, 99, 0),
    rumpf: ganz(a.rumpf, 0, 99, 0),
    rohr: ganz(a.rohr, 0, 99, 0),
    spur: ganz(a.spur, 0, 99, 0),
  };
  if (typeof r.karriere === 'object' && r.karriere !== null && !Array.isArray(r.karriere)) {
    for (const [k, v] of Object.entries(r.karriere)) {
      const sterne = ganz(v, 0, 3, 0);
      if (/^[a-z0-9-]{1,32}$/.test(k) && sterne > 0) p.karriere[k] = sterne;
    }
  }
  return p;
}

const SCHLUESSEL = 'panzerschlacht-2d.profil';

/** Lädt das Profil aus dem Browser (ohne localStorage, etwa in Tests: ein neues). */
export function ladeProfil(): Profil {
  try {
    const roh = localStorage.getItem(SCHLUESSEL);
    return roh ? bereinigeProfil(JSON.parse(roh)) : neuesProfil();
  } catch {
    return neuesProfil();
  }
}

export function speichereProfil(p: Profil): void {
  try {
    localStorage.setItem(SCHLUESSEL, JSON.stringify(p));
  } catch {
    // kein localStorage (Tests, privater Modus): dann eben nicht
  }
}

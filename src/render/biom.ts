/**
 * Farben des Bodens je „Biom“: einfarbig, mit etwas hellerer Kante und
 * nach unten dunkler. Standard ist Hellblau; Mond und Nacht haben ihre eigene Farbe, die Gebiete
 * der Karriere auch. Nur Anzeige.
 */
import { GEBIETE, type Mission } from '../karriere/missionen';
import type { Umgebungsart } from '../sim/umgebung';

export type Biom = 'normal' | 'eis' | 'wueste' | 'vulkan' | 'mond' | 'nacht';

export interface BiomFarben {
  boden: string;
  kante: string;
  /** Farbe des Nebels in der Luft und wie dicht er ist (0 bis 1). */
  nebel: string;
  dichte: number;
}

export const BIOME: Record<Biom, BiomFarben> = {
  normal: { boden: '#6fb1df', kante: '#b9e2fb', nebel: '#b3c7da', dichte: 1 },
  eis: { boden: '#dcebf5', kante: '#ffffff', nebel: '#d5ecff', dichte: 1.2 },
  wueste: { boden: '#d9c23f', kante: '#f6e788', nebel: '#e8cf86', dichte: 1 },
  vulkan: { boden: '#e2675f', kante: '#ffa89c', nebel: '#ff9a86', dichte: 1.2 },
  mond: { boden: '#b3b6c2', kante: '#e6e8f2', nebel: '#b9bfd6', dichte: 0.5 },
  nacht: { boden: '#4a3f86', kante: '#8578cf', nebel: '#8a86d8', dichte: 1 },
};

const JE_GEBIET: Record<string, Biom> = { wueste: 'wueste', eis: 'eis', vulkan: 'vulkan' };

/** Das Biom eines Matches: Mond und Nacht gehen vor, sonst das Gebiet der Mission. */
export function biomVon(umgebung: Umgebungsart, mission: Mission | null = null): Biom {
  if (umgebung !== 'normal') return umgebung;
  return (mission && JE_GEBIET[GEBIETE[mission.gebiet]!.id]) || 'normal';
}

/** Farbe „#rrggbb“ als Zahlen, mit k aufgehellt oder abgedunkelt. */
export function rgb(hex: string, k = 1): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number): number => Math.max(0, Math.min(255, Math.round(v * k)));
  return [f(n >> 16), f((n >> 8) & 255), f(n & 255)];
}

/** Farben der Brocken, die eine Explosion aus dem Boden reißt. */
export function brockenFarben(biom: Biom): string[] {
  const { boden, kante } = BIOME[biom];
  return [1, 0.85, 0.7].map((k) => `rgb(${rgb(boden, k).join(',')})`).concat(kante);
}

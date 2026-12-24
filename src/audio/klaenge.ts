/**
 * Die Klang-Tabelle: DIE Datei zum Ändern, wenn etwas anders klingen soll.
 *
 * REZEPTE beschreibt jeden Klang als Schichten (audio/synth.ts). SCHUSS_FAMILIEN sagt, welche
 * Waffen-Familie beim Abschuss wie klingt; SCHUSS_WAFFEN überschreibt einzelne Waffen. Die Größe
 * des Geschosses (sim/weapons/geschosse.ts) macht den Klang höher und leiser oder tiefer und lauter.
 */
import { geschossBild, type Groesse } from '../sim/weapons/geschosse';
import type { WeaponDef } from '../sim/weapons/typ';
import type { Rezept } from './synth';

export const REZEPTE = {
  // ---------- Abschüsse ----------
  /** Liegt unter jedem Schuss (wuensche.ts): Schlag, dunkler Druck und Nachhall. */
  abschuss: [
    { welle: 'sine', von: 120, bis: 32, dauer: 0.38, laut: 0.85, an: 0.002, rau: 3 },
    {
      welle: 'rauschen',
      dauer: 0.12,
      laut: 0.5,
      an: 0.001,
      rau: 5,
      filter: { art: 'lowpass', von: 2400, bis: 300 },
    },
    {
      welle: 'rauschen',
      dauer: 0.6,
      ab: 0.05,
      laut: 0.28,
      an: 0.03,
      filter: { art: 'lowpass', von: 520, bis: 70 },
    },
  ],
  wumms: [
    { welle: 'sine', von: 150, bis: 45, dauer: 0.26, laut: 0.7 },
    { welle: 'rauschen', dauer: 0.16, laut: 0.45, filter: { art: 'lowpass', von: 1400, bis: 200 } },
  ],
  plopp: [
    { welle: 'triangle', von: 520, bis: 160, dauer: 0.11, laut: 0.55 },
    { welle: 'rauschen', dauer: 0.04, laut: 0.25, filter: { art: 'highpass', von: 1500 } },
  ],
  blubb: [
    { welle: 'sine', von: 260, bis: 780, dauer: 0.09, laut: 0.5 },
    { welle: 'sine', von: 340, bis: 980, dauer: 0.08, ab: 0.07, laut: 0.35 },
  ],
  boing: [
    {
      welle: 'triangle',
      von: 190,
      bis: 420,
      dauer: 0.3,
      laut: 0.55,
      zittern: { hz: 22, tiefe: 45 },
    },
  ],
  zischen: [
    {
      welle: 'rauschen',
      dauer: 0.38,
      laut: 0.55,
      an: 0.05,
      filter: { art: 'bandpass', von: 3200, bis: 6500, q: 3 },
    },
  ],
  pfeifen: [
    {
      welle: 'rauschen',
      dauer: 0.45,
      laut: 0.4,
      an: 0.03,
      filter: { art: 'bandpass', von: 1700, bis: 500, q: 3 },
    },
    {
      welle: 'sawtooth',
      von: 420,
      bis: 130,
      dauer: 0.35,
      laut: 0.12,
      an: 0.03,
      filter: { art: 'lowpass', von: 900 },
    },
  ],
  rattern: [
    { welle: 'square', von: 180, bis: 90, dauer: 0.05, laut: 0.3 },
    { welle: 'rauschen', dauer: 0.06, laut: 0.4, filter: { art: 'bandpass', von: 2200, q: 1.5 } },
  ],
  pling: [
    {
      welle: 'square',
      von: 310,
      bis: 290,
      dauer: 0.22,
      laut: 0.2,
      filter: { art: 'bandpass', von: 1500, q: 3 },
    },
    { welle: 'sine', von: 640, bis: 600, dauer: 0.3, laut: 0.2 },
    { welle: 'rauschen', dauer: 0.03, laut: 0.35, filter: { art: 'bandpass', von: 2600, q: 1 } },
  ],
  klong: [
    { welle: 'square', von: 196, dauer: 0.32, laut: 0.25, filter: { art: 'lowpass', von: 1800 } },
    { welle: 'sine', von: 523, dauer: 0.4, laut: 0.28 },
    { welle: 'sine', von: 90, bis: 50, dauer: 0.2, laut: 0.5 },
  ],
  rumpeln: [
    {
      welle: 'sawtooth',
      von: 80,
      bis: 42,
      dauer: 0.35,
      laut: 0.35,
      zittern: { hz: 30, tiefe: 14 },
    },
    { welle: 'rauschen', dauer: 0.3, laut: 0.45, filter: { art: 'lowpass', von: 420, bis: 140 } },
  ],
  fauchen: [
    {
      welle: 'rauschen',
      dauer: 0.34,
      laut: 0.6,
      an: 0.08,
      filter: { art: 'lowpass', von: 500, bis: 3000 },
    },
  ],
  // ---------- alles Übrige ----------
  teil: [{ welle: 'triangle', von: 900, bis: 500, dauer: 0.06, laut: 0.16 }],
  explosion: [
    { welle: 'rauschen', dauer: 0.5, laut: 0.65, filter: { art: 'lowpass', von: 2200, bis: 120 } },
    { welle: 'sine', von: 110, bis: 34, dauer: 0.42, laut: 0.65 },
  ],
  wand: [
    {
      welle: 'square',
      von: 210,
      bis: 150,
      dauer: 0.08,
      laut: 0.18,
      filter: { art: 'lowpass', von: 1400 },
    },
    { welle: 'rauschen', dauer: 0.04, laut: 0.25, filter: { art: 'bandpass', von: 1800, q: 1.5 } },
  ],
  treffer: [
    { welle: 'square', von: 330, bis: 180, dauer: 0.09, laut: 0.22 },
    { welle: 'rauschen', dauer: 0.05, laut: 0.25, filter: { art: 'highpass', von: 2500 } },
  ],
  krit: [
    { welle: 'square', von: 330, bis: 180, dauer: 0.09, laut: 0.22 },
    { welle: 'sine', von: 1568, dauer: 0.16, ab: 0.03, laut: 0.35 },
    { welle: 'sine', von: 2349, dauer: 0.2, ab: 0.09, laut: 0.25 },
  ],
  kiste: [
    { welle: 'triangle', von: 587, dauer: 0.09, laut: 0.35 },
    { welle: 'triangle', von: 880, dauer: 0.09, ab: 0.07, laut: 0.35 },
    { welle: 'triangle', von: 1175, dauer: 0.18, ab: 0.14, laut: 0.35 },
  ],
  zerstoert: [
    { welle: 'rauschen', dauer: 1.2, laut: 0.8, filter: { art: 'lowpass', von: 3000, bis: 90 } },
    { welle: 'sine', von: 90, bis: 26, dauer: 1.0, laut: 0.8 },
    { welle: 'sawtooth', von: 220, bis: 40, dauer: 0.6, laut: 0.25 },
  ],
  zug: [
    { welle: 'triangle', von: 220, dauer: 0.12, laut: 0.4 },
    { welle: 'triangle', von: 330, dauer: 0.22, ab: 0.11, laut: 0.4 },
  ],
  sieg: [
    { welle: 'triangle', von: 440, dauer: 0.16, laut: 0.35 },
    { welle: 'triangle', von: 659, dauer: 0.16, ab: 0.14, laut: 0.35 },
    { welle: 'triangle', von: 587, dauer: 0.16, ab: 0.28, laut: 0.35 },
    { welle: 'triangle', von: 880, dauer: 0.9, ab: 0.44, laut: 0.32 },
    { welle: 'triangle', von: 740, dauer: 0.9, ab: 0.44, laut: 0.22 },
    { welle: 'sine', von: 294, dauer: 0.9, ab: 0.44, laut: 0.28 },
  ],
  niederlage: [
    { welle: 'triangle', von: 392, dauer: 0.3, laut: 0.35 },
    { welle: 'triangle', von: 311, dauer: 0.3, ab: 0.28, laut: 0.35 },
    { welle: 'triangle', von: 277, dauer: 0.3, ab: 0.56, laut: 0.35 },
    { welle: 'triangle', von: 196, bis: 185, dauer: 1.0, ab: 0.84, laut: 0.4 },
    { welle: 'sine', von: 98, dauer: 1.0, ab: 0.84, laut: 0.3 },
  ],
  unentschieden: [
    { welle: 'triangle', von: 349, dauer: 0.22, laut: 0.35 },
    { welle: 'triangle', von: 466, dauer: 0.22, ab: 0.22, laut: 0.35 },
    { welle: 'triangle', von: 349, dauer: 0.6, ab: 0.44, laut: 0.3 },
  ],
  /** Mechanischer Schalter: Anschlag mit etwas Gehäuse, kurz danach das Einrasten. */
  klick: [
    {
      welle: 'rauschen',
      dauer: 0.014,
      laut: 0.5,
      an: 0.0005,
      filter: { art: 'bandpass', von: 2300, q: 1.4 },
    },
    { welle: 'triangle', von: 210, bis: 110, dauer: 0.03, laut: 0.3, an: 0.0005 },
    {
      welle: 'rauschen',
      dauer: 0.009,
      ab: 0.042,
      laut: 0.28,
      an: 0.0005,
      filter: { art: 'bandpass', von: 3400, q: 1.8 },
    },
  ],
} satisfies Record<string, Rezept>;

export type KlangName = keyof typeof REZEPTE;

export const SCHUSS_FAMILIEN: Record<string, KlangName> = {
  Knallerbse: 'wumms',
  Dreierpack: 'wumms',
  Hüpfer: 'wumms',
  Beule: 'rumpeln',
  Erbsenpistole: 'rattern',
  Rinnsal: 'blubb',
  Dauerfeuer: 'rattern',
  Adlerauge: 'pfeifen',
  Ananas: 'wumms',
  Bruchpilot: 'pfeifen',
  Stachelbeere: 'wumms',
  Kullerkeks: 'rumpeln',
  Rückwärtsrolle: 'rumpeln',
  Bananenschale: 'plopp',
  Glühwürmchen: 'pling',
  Hüpfburg: 'boing',
  Maulwurf: 'rumpeln',
  Erdloch: 'rumpeln',
  Wühlmaus: 'rumpeln',
  Luftpost: 'pfeifen',
  Amboss: 'klong',
  Funke: 'fauchen',
  Horizont: 'pling',
  Gänseblümchen: 'plopp',
  Rüttelplatte: 'rumpeln',
  Blindschleiche: 'zischen',
  Reißverschluss: 'zischen',
  Schmied: 'klong',
};

export const SCHUSS_WAFFEN: Record<string, KlangName> = {
  Kehrbesen: 'fauchen',
  Königskobra: 'zischen',
};

/** Kleine Geschosse klingen heller und leiser, große tiefer und lauter; insgesamt eher dunkel. */
export const GROESSEN_KLANG: Record<Groesse, { hoehe: number; laut: number }> = {
  winzig: { hoehe: 1.1, laut: 0.55 },
  klein: { hoehe: 1, laut: 0.6 },
  mittel: { hoehe: 0.76, laut: 0.8 },
  gross: { hoehe: 0.55, laut: 1 },
  riesig: { hoehe: 0.5, laut: 1 },
};

export function schussKlang(w: Pick<WeaponDef, 'name' | 'familie'>): {
  klang: KlangName;
  hoehe: number;
  laut: number;
} {
  const klang = SCHUSS_WAFFEN[w.name] ?? SCHUSS_FAMILIEN[w.familie] ?? 'wumms';
  return { klang, ...GROESSEN_KLANG[geschossBild(w).groesse] };
}

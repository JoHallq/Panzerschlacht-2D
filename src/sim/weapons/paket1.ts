/**
 * Waffen, Paket 1 (Schritt 2.4): Familien, die mit den Grundbausteinen auskommen.
 * Werte aus dem Design-Dokument, Abschnitt Waffen.
 */
import { BASIS, type WaffenDaten } from './typ';

/**
 * Sprengwaffe (blastOnTank) ist von den ersten fünf nur der Hüpfer; die Beule baut ohnehin auf,
 * die Erbsenpistole lässt das Gelände ohnehin heil.
 */
export const PAKET1: WaffenDaten[] = [
  // Einfacher Schuss
  { ...BASIS, name: 'Knallerbse', familie: 'Knallerbse', radius: 18, damage: 10 },
  // Drei Projektile im Fächer; bei 45° landen die beiden äußeren am selben Punkt
  {
    ...BASIS,
    name: 'Dreierpack',
    familie: 'Dreierpack',
    count: 3,
    spread: 50,
    radius: 14,
    damage: 8,
    damageFar: 20,
  },
  // Prallt einmal harmlos ab, explodiert beim nächsten Bodenkontakt; Sprengwaffe, sprengt auch am Panzer
  {
    ...BASIS,
    name: 'Hüpfer',
    familie: 'Hüpfer',
    bounces: 1,
    blastOnTank: true,
    radius: 26,
    damage: 30,
  },
  // Schüttet einen Erdhügel auf und schadet allen darin
  { ...BASIS, name: 'Beule', familie: 'Beule', terrain: 'build', radius: 30, damage: 20 },
  // Drei gerade Schüsse ohne Schwerkraft, windfest, lassen das Gelände heil
  {
    ...BASIS,
    name: 'Erbsenpistole',
    familie: 'Erbsenpistole',
    count: 3,
    interval: 8,
    speed: 14 * 4096,
    gravity: false,
    windproof: true,
    terrain: 'none',
    radius: 8,
    damage: 10,
  },
];

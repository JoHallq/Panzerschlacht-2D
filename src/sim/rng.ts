/**
 * Zufall mit Seed (mulberry32) für die Simulation.
 * Nur ganze 32-Bit-Zahlen, der Zustand ist eine einzige Zahl und damit serialisierbar.
 */
export class Rng {
  private state: number;

  constructor(seed: number) {
    this.state = seed >>> 0;
  }

  /** Nächste Zufallszahl als vorzeichenlose 32-Bit-Zahl. */
  nextU32(): number {
    this.state = (this.state + 0x6d2b79f5) >>> 0;
    let t = this.state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return (t ^ (t >>> 14)) >>> 0;
  }

  /** Ganze Zahl von 0 bis n - 1, ohne Verzerrung. */
  below(n: number): number {
    if (!Number.isInteger(n) || n <= 0 || n > 0x100000000) {
      throw new RangeError('Rng.below: n muss eine ganze Zahl von 1 bis 2^32 sein');
    }
    const limit = 0x100000000 - (0x100000000 % n);
    let x = this.nextU32();
    while (x >= limit) x = this.nextU32();
    return x % n;
  }

  /** Ganze Zahl von min bis max, beide eingeschlossen. */
  int(min: number, max: number): number {
    return min + this.below(max - min + 1);
  }

  /** true mit der Wahrscheinlichkeit percent / 100. */
  chance(percent: number): boolean {
    return this.below(100) < percent;
  }

  /** Ein zufälliges Element. */
  pick<T>(items: readonly T[]): T {
    if (items.length === 0) throw new RangeError('Rng.pick: leere Liste');
    return items[this.below(items.length)]!;
  }

  /** Mischt die Liste an Ort und Stelle (Fisher-Yates). */
  shuffle<T>(items: T[]): T[] {
    for (let i = items.length - 1; i > 0; i--) {
      const j = this.below(i + 1);
      const tmp = items[i]!;
      items[i] = items[j]!;
      items[j] = tmp;
    }
    return items;
  }

  getState(): number {
    return this.state;
  }

  setState(state: number): void {
    this.state = state >>> 0;
  }
}

/** Seed aus einem Text, z. B. einem Map-Code (FNV-1a über UTF-16-Einheiten). */
export function seedFromString(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/**
 * Prüfsumme über den Spielzustand (FNV-1a, 32 Bit).
 * Im Multiplayer vergleicht jeder Mitspieler nach jeder Runde diesen Wert.
 */
export class Hasher {
  private h = 0x811c9dc5;

  private byte(b: number): void {
    this.h ^= b & 0xff;
    this.h = Math.imul(this.h, 0x01000193);
  }

  private u32(v: number): void {
    this.byte(v);
    this.byte(v >>> 8);
    this.byte(v >>> 16);
    this.byte(v >>> 24);
  }

  /** Eine ganze Zahl im sicheren Bereich (|n| < 2^53) aufnehmen. */
  int(n: number): this {
    if (!Number.isSafeInteger(n)) {
      throw new RangeError(`Hasher.int: keine sichere ganze Zahl: ${n}`);
    }
    // in niedrige und hohe 32 Bit aufteilen, Vorzeichen über das Zweierkomplement der hohen Hälfte
    this.u32(n >>> 0);
    this.u32(Math.floor(n / 0x100000000) | 0);
    return this;
  }

  ints(values: ArrayLike<number>): this {
    this.int(values.length);
    for (let i = 0; i < values.length; i++) this.int(values[i]!);
    return this;
  }

  bool(b: boolean): this {
    this.byte(b ? 1 : 0);
    return this;
  }

  /** Rohe Bytes, z. B. die Gelände-Maske. */
  bytes(data: Uint8Array): this {
    this.int(data.length);
    // wie byte(), aber mit lokaler Variable: die Maske hat über eine Million Bytes
    let h = this.h;
    for (let i = 0; i < data.length; i++) h = Math.imul(h ^ data[i]!, 0x01000193);
    this.h = h;
    return this;
  }

  string(s: string): this {
    this.int(s.length);
    for (let i = 0; i < s.length; i++) {
      const c = s.charCodeAt(i);
      this.byte(c);
      this.byte(c >>> 8);
    }
    return this;
  }

  digest(): number {
    return this.h >>> 0;
  }
}

/** Prüfsumme über eine Liste ganzer Zahlen. */
export function hashInts(values: ArrayLike<number>): number {
  return new Hasher().ints(values).digest();
}

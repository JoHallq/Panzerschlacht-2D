import { describe, expect, it } from 'vitest';
import {
  ANGLE_FULL,
  FP_ONE,
  TRIG_ONE,
  cosA,
  fpDiv,
  fpMul,
  fpToInt,
  idiv,
  isqrt,
  mulCos,
  mulSin,
  normAngle,
  sinA,
  toFp,
} from '../src/sim/fixed';

const rad = (tenths: number) => (tenths / 10) * (Math.PI / 180);

describe('Sinustabelle', () => {
  it('stimmt für jeden Zehntelgrad auf 1/1000 mit Math.sin überein', () => {
    let maxErr = 0;
    for (let a = 0; a < ANGLE_FULL; a++) {
      maxErr = Math.max(maxErr, Math.abs(sinA(a) / TRIG_ONE - Math.sin(rad(a))));
      maxErr = Math.max(maxErr, Math.abs(cosA(a) / TRIG_ONE - Math.cos(rad(a))));
    }
    expect(maxErr).toBeLessThan(0.001);
  });

  it('trifft die Eckwerte exakt', () => {
    expect(sinA(0)).toBe(0);
    expect(sinA(900)).toBe(TRIG_ONE);
    expect(sinA(1800)).toBe(0);
    expect(sinA(2700)).toBe(-TRIG_ONE);
    expect(cosA(0)).toBe(TRIG_ONE);
    expect(cosA(1800)).toBe(-TRIG_ONE);
  });

  it('normalisiert Winkel außerhalb von 0 bis 3599', () => {
    expect(normAngle(-1)).toBe(3599);
    expect(normAngle(3600)).toBe(0);
    expect(normAngle(-7200 + 5)).toBe(5);
    expect(sinA(-900)).toBe(-TRIG_ONE);
    expect(sinA(900 + 3600 * 3)).toBe(TRIG_ONE);
  });

  it('zerlegt eine Geschwindigkeit in x und y', () => {
    const v = toFp(10);
    expect(mulCos(v, 0)).toBe(v);
    expect(mulSin(v, 0)).toBe(0);
    expect(mulSin(v, 900)).toBe(v);
    // 45°: beide Anteile ungefähr v / √2
    expect(Math.abs(mulCos(v, 450) - v / Math.SQRT2)).toBeLessThan(2);
  });
});

describe('Festkomma', () => {
  it('rechnet um und multipliziert', () => {
    expect(toFp(3)).toBe(3 * FP_ONE);
    expect(fpToInt(toFp(7) + 255)).toBe(7);
    expect(fpToInt(-1)).toBe(-1);
    expect(fpMul(toFp(3), toFp(4))).toBe(toFp(12));
    expect(fpMul(FP_ONE / 2, FP_ONE / 2)).toBe(FP_ONE / 4);
    expect(fpDiv(toFp(1), toFp(4))).toBe(FP_ONE / 4);
  });

  it('rundet bei Division immer ab', () => {
    expect(idiv(7, 2)).toBe(3);
    expect(idiv(-7, 2)).toBe(-4);
  });

  it('zieht ganzzahlige Wurzeln', () => {
    for (let n = 0; n < 5000; n++) {
      const r = isqrt(n);
      expect(r * r).toBeLessThanOrEqual(n);
      expect((r + 1) * (r + 1)).toBeGreaterThan(n);
    }
    expect(isqrt(2 ** 52)).toBe(2 ** 26);
    expect(isqrt(2 ** 52 - 1)).toBe(2 ** 26 - 1);
  });
});

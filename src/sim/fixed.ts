/**
 * Festkomma-Mathe für die deterministische Simulation.
 *
 * Positionen und Geschwindigkeiten sind ganze Zahlen in 1/256 Pixel (FP_ONE = 256).
 * Winkel sind ganze Zahlen in Zehntelgrad: 0 bis 3599, 0 = rechts, 900 = oben.
 * Sinus und Kosinus kommen aus einer Tabelle mit dem Maßstab TRIG_ONE = 65536.
 *
 * Alle Rechnungen hier nutzen nur +, -, *, / und Runden auf ganzen Zahlen
 * im sicheren Bereich (|x| < 2^53). Das ist in jedem Browser bitgenau gleich.
 * Math.sin, Math.sqrt usw. sind es nicht garantiert.
 */

export const FP_SHIFT = 8;
export const FP_ONE = 1 << FP_SHIFT;

/** Ganze Zahl (Pixel) in Festkomma. */
export function toFp(n: number): number {
  return n * FP_ONE;
}

/** Festkomma in ganze Pixel, abgerundet. */
export function fpToInt(fp: number): number {
  return Math.floor(fp / FP_ONE);
}

/** Produkt zweier Festkommazahlen, abgerundet. */
export function fpMul(a: number, b: number): number {
  return Math.floor((a * b) / FP_ONE);
}

/** Quotient zweier Festkommazahlen, abgerundet. */
export function fpDiv(a: number, b: number): number {
  return Math.floor((a * FP_ONE) / b);
}

/** Ganzzahlige Division, die immer abrundet (auch bei negativen Zahlen). */
export function idiv(a: number, b: number): number {
  return Math.floor(a / b);
}

export function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

/** Abgerundete Quadratwurzel einer nicht negativen ganzen Zahl (Newton-Verfahren). */
export function isqrt(n: number): number {
  if (n < 0) throw new RangeError('isqrt: negative Zahl');
  if (n < 2) return n;
  let x = n;
  let y = Math.floor((x + 1) / 2);
  while (y < x) {
    x = y;
    y = Math.floor((x + Math.floor(n / x)) / 2);
  }
  return x;
}

// ---------------------------------------------------------------- Winkel

/** Zehntelgrad pro Vollkreis. */
export const ANGLE_FULL = 3600;
export const ANGLE_QUARTER = 900;
/** Maßstab der Sinustabelle: sin(90°) = TRIG_ONE. */
export const TRIG_ONE = 65536;

/**
 * Viertelwelle 0° bis 90° in Zehntelgrad, per Taylor-Reihe mit reiner
 * Grundrechenart berechnet und gerundet. Dadurch überall identisch.
 */
const QUARTER_SIN: Int32Array = (() => {
  const PI = 3.141592653589793;
  const table = new Int32Array(ANGLE_QUARTER + 1);
  for (let i = 0; i <= ANGLE_QUARTER; i++) {
    const x = (i * PI) / (ANGLE_FULL / 2);
    let term = x;
    let sum = x;
    for (let k = 1; k < 12; k++) {
      term = (-term * x * x) / (2 * k * (2 * k + 1));
      sum += term;
    }
    table[i] = Math.round(sum * TRIG_ONE);
  }
  table[ANGLE_QUARTER] = TRIG_ONE;
  return table;
})();

/** Winkel auf 0 bis 3599 bringen. */
export function normAngle(a: number): number {
  const r = a % ANGLE_FULL;
  return r < 0 ? r + ANGLE_FULL : r;
}

/** Sinus eines Winkels in Zehntelgrad, Ergebnis im Maßstab TRIG_ONE. */
export function sinA(angle: number): number {
  const a = normAngle(angle);
  if (a <= ANGLE_QUARTER) return QUARTER_SIN[a]!;
  if (a <= 2 * ANGLE_QUARTER) return QUARTER_SIN[2 * ANGLE_QUARTER - a]!;
  if (a <= 3 * ANGLE_QUARTER) return -QUARTER_SIN[a - 2 * ANGLE_QUARTER]!;
  return -QUARTER_SIN[ANGLE_FULL - a]!;
}

/** Kosinus eines Winkels in Zehntelgrad, Ergebnis im Maßstab TRIG_ONE. */
export function cosA(angle: number): number {
  return sinA(angle + ANGLE_QUARTER);
}

/**
 * Steigungswinkel in Zehntelgrad (0 bis 900) für eine Strecke run und eine Höhe rise (beide ≥ 0),
 * also atan(rise / run), ohne atan: Binärsuche über die Sinustabelle.
 */
export function slopeAngle(run: number, rise: number): number {
  if (run <= 0) return rise > 0 ? ANGLE_QUARTER : 0;
  let lo = 0;
  let hi = ANGLE_QUARTER;
  // größter Winkel a mit run * sin(a) <= rise * cos(a), also tan(a) <= rise / run
  while (lo < hi) {
    const mid = Math.floor((lo + hi + 1) / 2);
    if (run * sinA(mid) <= rise * cosA(mid)) lo = mid;
    else hi = mid - 1;
  }
  return lo;
}

/** Wert mal Sinus, abgerundet: v * sin(angle). */
export function mulSin(v: number, angle: number): number {
  return Math.floor((v * sinA(angle)) / TRIG_ONE);
}

/** Wert mal Kosinus, abgerundet: v * cos(angle). */
export function mulCos(v: number, angle: number): number {
  return Math.floor((v * cosA(angle)) / TRIG_ONE);
}

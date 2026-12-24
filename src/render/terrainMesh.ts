/**
 * Gelände-Geometrie aus der Pixel-Maske. Rein, ohne DOM, damit testbar.
 *
 * Ablauf:
 * 1. Marching Squares auf einem groben Raster (Schrittweite `step`) liefert geschlossene Umrisse.
 *    Jeder Umriss ist so orientiert, dass der Boden links der Laufrichtung liegt (y nach unten).
 *    Äußere Umrisse haben dadurch negative, Löcher (Höhlen) positive Fläche (Schnürsenkelformel).
 * 2. Douglas-Peucker macht daraus wenige, kantige Eckpunkte (Low-Poly-Look).
 * 3. Aus den Umrissen werden die Oberkanten-Linien (Luft darüber) gewonnen.
 */

export interface Punkt {
  x: number;
  y: number;
}

export type Umriss = Punkt[];

/** Vorzeichenbehaftete Fläche (Schnürsenkelformel). Bei y nach unten: positiv = im Uhrzeigersinn. */
export function flaeche(p: Umriss): number {
  let s = 0;
  for (let i = 0; i < p.length; i++) {
    const a = p[i]!;
    const b = p[(i + 1) % p.length]!;
    s += a.x * b.y - b.x * a.y;
  }
  return s / 2;
}

/**
 * Marching Squares auf der Maske. Gibt geschlossene Umrisse zurück, Boden liegt links der Laufrichtung.
 * Der Rand des Rasters ist Luft, dadurch sind alle Umrisse geschlossen. Sie reichen höchstens
 * `step` Pixel über die Maske hinaus.
 */
export function umrisseAusMaske(
  mask: Uint8Array,
  width: number,
  height: number,
  step: number,
): Umriss[] {
  const nx = Math.ceil((width - 1) / step) + 1;
  const ny = Math.ceil((height - 1) / step) + 1;
  const NX = nx + 2;
  const NY = ny + 2;
  const grid = new Uint8Array(NX * NY);
  for (let j = 0; j < ny; j++) {
    const py = Math.min(j * step, height - 1);
    for (let i = 0; i < nx; i++) {
      const px = Math.min(i * step, width - 1);
      grid[(j + 1) * NX + (i + 1)] = mask[py * width + px] !== 0 ? 1 : 0;
    }
  }

  // Kanten-IDs: waagerecht (n*2) und senkrecht (n*2+1) ab Knoten n.
  const next = new Int32Array(NX * NY * 2).fill(-1);
  const link = (a: number, b: number): void => {
    next[a] = b;
  };
  for (let cj = 0; cj < NY - 1; cj++) {
    for (let ci = 0; ci < NX - 1; ci++) {
      const n = cj * NX + ci;
      const code = grid[n]! * 8 + grid[n + 1]! * 4 + grid[n + NX + 1]! * 2 + grid[n + NX]!;
      if (code === 0 || code === 15) continue;
      const T = n * 2;
      const B = (n + NX) * 2;
      const L = n * 2 + 1;
      const R = (n + 1) * 2 + 1;
      switch (code) {
        case 1:
          link(B, L);
          break;
        case 2:
          link(R, B);
          break;
        case 3:
          link(R, L);
          break;
        case 4:
          link(T, R);
          break;
        case 5:
          link(T, R);
          link(B, L);
          break;
        case 6:
          link(T, B);
          break;
        case 7:
          link(T, L);
          break;
        case 8:
          link(L, T);
          break;
        case 9:
          link(B, T);
          break;
        case 10:
          link(L, T);
          link(R, B);
          break;
        case 11:
          link(R, T);
          break;
        case 12:
          link(L, R);
          break;
        case 13:
          link(B, R);
          break;
        case 14:
          link(L, B);
          break;
      }
    }
  }

  const fest = (x: number, y: number): boolean =>
    mask[Math.min(y, height - 1) * width + Math.min(x, width - 1)] !== 0;

  /**
   * Punkt auf einer Rasterkante: Wo möglich die echte Grenze zwischen Boden und Luft aus der
   * Pixel-Maske, sonst die Kantenmitte. Mit der Kantenmitte allein springt der Umriss dort, wo die
   * Oberfläche genau an einer Rasterzeile pendelt, um eine ganze Zelle hin und her (Zacken).
   */
  const mitte = (id: number): Punkt => {
    const n = id >> 1;
    const gi = n % NX;
    const gj = (n - gi) / NX;
    const x = (gi - 1) * step;
    const y = (gj - 1) * step;
    const senkrecht = (id & 1) === 1;
    const innen = x >= 0 && y >= 0 && x < width && y < height;
    if (innen) {
      if (senkrecht && y + step <= height - 1) {
        const a = fest(x, y);
        for (let k = 1; k <= step; k++) if (fest(x, y + k) !== a) return { x, y: y + k - 0.5 };
      } else if (!senkrecht && x + step <= width - 1) {
        const a = fest(x, y);
        for (let k = 1; k <= step; k++) if (fest(x + k, y) !== a) return { x: x + k - 0.5, y };
      }
    }
    return senkrecht ? { x, y: y + step / 2 } : { x: x + step / 2, y };
  };

  const besucht = new Uint8Array(next.length);
  const umrisse: Umriss[] = [];
  for (let start = 0; start < next.length; start++) {
    if (next[start]! < 0 || besucht[start]) continue;
    const loop: Umriss = [];
    let e = start;
    while (e >= 0 && !besucht[e]) {
      besucht[e] = 1;
      loop.push(mitte(e));
      e = next[e]!;
    }
    if (loop.length >= 3) umrisse.push(loop);
  }
  return umrisse;
}

function abstandZurStrecke(p: Punkt, a: Punkt, b: Punkt): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len2 = dx * dx + dy * dy;
  if (len2 === 0) return Math.hypot(p.x - a.x, p.y - a.y);
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

/** Douglas-Peucker auf einer offenen Punktfolge (Anfang und Ende bleiben). */
function dpOffen(pts: Punkt[], tol: number): Punkt[] {
  const n = pts.length;
  if (n < 3) return pts.slice();
  const behalten = new Uint8Array(n);
  behalten[0] = 1;
  behalten[n - 1] = 1;
  const stapel: [number, number][] = [[0, n - 1]];
  while (stapel.length > 0) {
    const [a, b] = stapel.pop()!;
    let maxD = -1;
    let maxI = -1;
    for (let i = a + 1; i < b; i++) {
      const d = abstandZurStrecke(pts[i]!, pts[a]!, pts[b]!);
      if (d > maxD) {
        maxD = d;
        maxI = i;
      }
    }
    if (maxD > tol) {
      behalten[maxI] = 1;
      stapel.push([a, maxI], [maxI, b]);
    }
  }
  return pts.filter((_, i) => behalten[i]);
}

/** Douglas-Peucker für einen geschlossenen Umriss. Anfangspunkt und der am weitesten entfernte bleiben. */
export function vereinfache(loop: Umriss, tol: number): Umriss {
  const n = loop.length;
  if (n <= 4) return loop.slice();
  let far = 0;
  let farD = -1;
  for (let i = 1; i < n; i++) {
    const d = Math.hypot(loop[i]!.x - loop[0]!.x, loop[i]!.y - loop[0]!.y);
    if (d > farD) {
      farD = d;
      far = i;
    }
  }
  const h1 = dpOffen(loop.slice(0, far + 1), tol);
  const h2 = dpOffen([...loop.slice(far), loop[0]!], tol);
  return [...h1.slice(0, -1), ...h2.slice(0, -1)];
}

/**
 * Oberkanten: zusammenhängende Linienzüge, bei denen Luft darüber liegt.
 * Der Boden liegt links der Laufrichtung, die Luft rechts davon, also zeigt die Außennormale
 * (-dy, dx) nach oben, wenn dx < 0 ist. `minSteigung` ist der kleinste Anteil von |dx| an der Länge.
 */
export function oberkanten(umrisse: Umriss[], minSteigung = 0.25): Punkt[][] {
  const laeufe: Punkt[][] = [];
  for (const loop of umrisse) {
    const n = loop.length;
    const oben: boolean[] = [];
    for (let i = 0; i < n; i++) {
      const a = loop[i]!;
      const b = loop[(i + 1) % n]!;
      const len = Math.hypot(b.x - a.x, b.y - a.y);
      oben.push(len > 0 && (a.x - b.x) / len > minSteigung);
    }
    const start = oben.indexOf(false);
    if (start < 0) {
      laeufe.push([...loop, loop[0]!]);
      continue;
    }
    let lauf: Punkt[] = [];
    for (let k = 1; k <= n; k++) {
      const i = (start + k) % n;
      if (oben[i]) {
        if (lauf.length === 0) lauf.push(loop[i]!);
        lauf.push(loop[(i + 1) % n]!);
      } else if (lauf.length > 0) {
        laeufe.push(lauf);
        lauf = [];
      }
    }
    if (lauf.length > 0) laeufe.push(lauf);
  }
  return laeufe;
}

export interface Gelaendeform {
  /** Vereinfachte, geschlossene Umrisse (Boden links der Laufrichtung). */
  umrisse: Umriss[];
  /** Linienzüge der Oberkante. */
  oberkanten: Punkt[][];
}

export interface FormOptionen {
  /** Rasterweite für Marching Squares in Pixeln. */
  step?: number;
  /** Toleranz der Vereinfachung in Pixeln. */
  toleranz?: number;
  /** Umrisse mit kleinerer Fläche (Pixel²) werden verworfen. */
  minFlaeche?: number;
}

export function baueGelaendeform(
  mask: Uint8Array,
  width: number,
  height: number,
  opt: FormOptionen = {},
): Gelaendeform {
  const step = opt.step ?? 5;
  const tol = opt.toleranz ?? 2;
  const minF = opt.minFlaeche ?? step * step;
  const umrisse: Umriss[] = [];
  for (const roh of umrisseAusMaske(mask, width, height, step)) {
    const v = vereinfache(roh, tol);
    if (v.length >= 3 && Math.abs(flaeche(v)) >= minF) umrisse.push(v);
  }
  return { umrisse, oberkanten: oberkanten(umrisse) };
}

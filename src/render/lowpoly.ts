/** Low-Poly-Flächen der Weltkarte (4.6): gewürfeltes Dreiecksnetz in den Grundtönen je Gebiet. */

/** Grundton (rot, grün, blau) je Gebiet: Wüste, Eis, Vulkan, Mond, Nacht. */
const GRUND = [
  [196, 140, 70],
  [120, 180, 215],
  [170, 60, 45],
  [150, 152, 164],
  [44, 58, 128],
] as const;

/** Zufall ohne Zustand: gleicher Eingang, gleiche Zahl 0 bis 1 (für das Low-Poly-Muster). */
function streu(a: number, b: number, c: number): number {
  let h = Math.imul(a + 1, 374761393) ^ Math.imul(b + 1, 668265263) ^ Math.imul(c + 1, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Low-Poly-Fläche eines Gebiets: gewürfeltes Dreiecksnetz in den Grundtönen. */
export function flaeche(
  c: CanvasRenderingContext2D,
  g: number,
  x: number,
  y: number,
  b: number,
  h: number,
): void {
  const sp = 8;
  const ze = 7;
  const punkt = (i: number, j: number): [number, number] => {
    const rand = i === 0 || j === 0 || i === sp || j === ze;
    const dx = rand ? 0 : (streu(g, i, j) - 0.5) * (b / sp) * 0.7;
    const dy = rand ? 0 : (streu(g, j, i + 40) - 0.5) * (h / ze) * 0.7;
    return [x + (i * b) / sp + dx, y + (j * h) / ze + dy];
  };
  const [r, gr, bl] = GRUND[g]!;
  c.save();
  c.beginPath();
  c.rect(x, y, b, h);
  c.clip();
  for (let j = 0; j < ze; j++) {
    for (let i = 0; i < sp; i++) {
      const ecken = [punkt(i, j), punkt(i + 1, j), punkt(i + 1, j + 1), punkt(i, j + 1)] as const;
      const dreiecke =
        (i + j) % 2 === 0
          ? [
              [ecken[0], ecken[1], ecken[2]],
              [ecken[0], ecken[2], ecken[3]],
            ]
          : [
              [ecken[0], ecken[1], ecken[3]],
              [ecken[1], ecken[2], ecken[3]],
            ];
      dreiecke.forEach((d, k) => {
        const hell = 0.35 + streu(g * 100 + i, j, k) * 0.5;
        c.fillStyle = `rgb(${Math.round(r * hell)}, ${Math.round(gr * hell)}, ${Math.round(bl * hell)})`;
        c.strokeStyle = 'rgba(2, 3, 10, 0.35)';
        c.lineWidth = 1;
        c.beginPath();
        c.moveTo(d[0]![0], d[0]![1]);
        c.lineTo(d[1]![0], d[1]![1]);
        c.lineTo(d[2]![0], d[2]![1]);
        c.closePath();
        c.fill();
        c.stroke();
      });
    }
  }
  if (g === 3) erde(c, x + 92, y + 138, 44);
  if (g === 4) sterne(c, x, y, b, h);
  c.restore();
}

/** Die Erde am Mondhimmel: ein blaues Vieleck mit grünen Flecken. */
function erde(c: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  const vieleck = (mx: number, my: number, radius: number, ecken: number, farbe: string): void => {
    c.beginPath();
    for (let i = 0; i < ecken; i++) {
      const w = (i / ecken) * Math.PI * 2;
      const rr = radius * (ecken > 8 ? 1 : 0.7 + streu(i, mx | 0, 5) * 0.5);
      c.lineTo(mx + Math.cos(w) * rr, my + Math.sin(w) * rr);
    }
    c.closePath();
    c.fillStyle = farbe;
    c.fill();
  };
  vieleck(x, y, r, 14, '#2f7fd6');
  vieleck(x - r * 0.3, y - r * 0.2, r * 0.42, 7, '#3fb56a');
  vieleck(x + r * 0.35, y + r * 0.35, r * 0.3, 6, '#3fb56a');
  vieleck(x + r * 0.2, y - r * 0.55, r * 0.2, 5, '#e8f4ff');
}

/** Sterne am Nachthimmel: kleine Rauten an festen, gewürfelten Stellen. */
function sterne(c: CanvasRenderingContext2D, x: number, y: number, b: number, h: number): void {
  for (let i = 0; i < 46; i++) {
    const px = x + streu(i, 1, 9) * b;
    const py = y + 60 + streu(i, 2, 9) * (h - 90);
    const r = 1.2 + streu(i, 3, 9) ** 3 * 4;
    c.fillStyle = `rgba(235, 240, 255, ${0.45 + streu(i, 4, 9) * 0.5})`;
    c.beginPath();
    c.moveTo(px, py - r);
    c.lineTo(px + r * 0.6, py);
    c.lineTo(px, py + r);
    c.lineTo(px - r * 0.6, py);
    c.fill();
  }
}

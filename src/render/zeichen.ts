/**
 * Kleine Bildzeichen für Anzeigen und Knöpfe (Bilder statt Text). Jedes
 * Zeichen liegt um (0, 0) in einem Feld von etwa -10 bis 10 und wird auf die gewünschte Größe
 * gestreckt; die Farbe kommt vom Aufrufer.
 */
type Maler = (c: CanvasRenderingContext2D) => void;

function linie(c: CanvasRenderingContext2D, punkte: readonly [number, number][], zu = false): void {
  c.beginPath();
  punkte.forEach(([x, y], i) => (i === 0 ? c.moveTo(x, y) : c.lineTo(x, y)));
  if (zu) c.closePath();
}

const schild: Maler = (c) => {
  c.beginPath();
  c.moveTo(0, -9);
  c.lineTo(8, -6);
  c.lineTo(8, 0);
  c.quadraticCurveTo(7, 6, 0, 9.5);
  c.quadraticCurveTo(-7, 6, -8, 0);
  c.lineTo(-8, -6);
  c.closePath();
  c.fill();
};

/** Bogen über einen Berg mit Pfeilspitze. */
const sprung: Maler = (c) => {
  c.lineWidth = 2.6;
  c.beginPath();
  c.moveTo(-8, 7);
  c.bezierCurveTo(-7, -10, 5, -11, 6, 1);
  c.stroke();
  linie(
    c,
    [
      [1.4, 0],
      [10.4, 0],
      [6, 8],
    ],
    true,
  );
  c.fill();
};

/** Schraubenschlüssel. */
const reparatur: Maler = (c) => {
  c.save();
  c.rotate(Math.PI / 4);
  c.fillRect(-2, -3, 4, 12.5);
  c.lineWidth = 3.4;
  c.beginPath();
  c.arc(0, -6, 4, -Math.PI / 2 + 0.75, -Math.PI / 2 - 0.75);
  c.stroke();
  c.restore();
};

const radar: Maler = (c) => {
  c.lineWidth = 1.5;
  for (const r of [9, 4.8]) {
    c.beginPath();
    c.arc(0, 0, r, 0, Math.PI * 2);
    c.stroke();
  }
  c.save();
  c.globalAlpha *= 0.45;
  c.beginPath();
  c.moveTo(0, 0);
  c.arc(0, 0, 9, -Math.PI / 2, -Math.PI / 8);
  c.closePath();
  c.fill();
  c.restore();
  c.beginPath();
  c.arc(-3.5, 3, 1.7, 0, Math.PI * 2);
  c.fill();
};

const herz: Maler = (c) => {
  c.beginPath();
  c.moveTo(0, 8.5);
  c.bezierCurveTo(-13, -1, -8, -10, -3.5, -8);
  c.quadraticCurveTo(-1, -7.4, 0, -4.4);
  c.quadraticCurveTo(1, -7.4, 3.5, -8);
  c.bezierCurveTo(8, -10, 13, -1, 0, 8.5);
  c.fill();
};

const zapfsaeule: Maler = (c) => {
  c.fillRect(-7, -9, 10, 17);
  c.fillRect(-9, 7, 14, 2.5);
  c.lineWidth = 1.6;
  linie(c, [
    [3, 0],
    [6, 0],
    [6, 5],
    [8.6, 5],
    [8.6, -4],
    [5.4, -7.6],
  ]);
  c.stroke();
  // Sichtfenster ausgestanzt
  c.save();
  c.fillStyle = 'rgba(5, 14, 27, 0.85)';
  c.fillRect(-5, -7, 6, 4.6);
  c.restore();
};

const kiste: Maler = (c) => {
  c.lineWidth = 2;
  c.lineJoin = 'round';
  c.strokeRect(-8.5, -3, 17, 11.5);
  linie(
    c,
    [
      [-9.5, -8],
      [9.5, -8],
      [9.5, -3],
      [-9.5, -3],
    ],
    true,
  );
  c.stroke();
  c.fillRect(-2, -4.5, 4, 5.5);
};

/** Drei Windstriche mit Schwung nach rechts; für die andere Richtung gespiegelt. */
const wind: Maler = (c) => {
  c.lineWidth = 2;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(-10, -3);
  c.lineTo(2, -3);
  c.arc(2, -6, 3, Math.PI / 2, -Math.PI * 0.75, true);
  c.moveTo(-8, 1.5);
  c.lineTo(7, 1.5);
  c.arc(7, -1.5, 3, Math.PI / 2, -Math.PI * 0.75, true);
  c.moveTo(-10, 6);
  c.lineTo(1, 6);
  c.stroke();
};

const blase: Maler = (c) => {
  linie(
    c,
    [
      [-9.5, -8],
      [9.5, -8],
      [9.5, 4],
      [-1, 4],
      [-6, 9],
      [-6, 4],
      [-9.5, 4],
    ],
    true,
  );
  c.lineWidth = 1.8;
  c.lineJoin = 'round';
  c.stroke();
  for (const x of [-4.6, 0, 4.6]) {
    c.beginPath();
    c.arc(x, -2, 1.3, 0, Math.PI * 2);
    c.fill();
  }
};

const ZEICHEN = { schild, sprung, reparatur, radar, herz, zapfsaeule, kiste, wind, blase };
export type Zeichen = keyof typeof ZEICHEN;

/** Die Items in der Reihenfolge von ITEM_ARTEN. */
export const ITEM_ZEICHEN: readonly Zeichen[] = ['schild', 'sprung', 'reparatur', 'radar'];

/** Zeichen mit Radius r um (x, y); spiegeln = nach links statt nach rechts. */
export function zeichneZeichen(
  c: CanvasRenderingContext2D,
  name: Zeichen,
  x: number,
  y: number,
  r: number,
  farbe: string,
  spiegeln = false,
): void {
  c.save();
  c.translate(x, y);
  c.scale((spiegeln ? -r : r) / 10, r / 10);
  c.fillStyle = farbe;
  c.strokeStyle = farbe;
  c.lineCap = 'butt';
  c.lineJoin = 'miter';
  ZEICHEN[name](c);
  c.restore();
}

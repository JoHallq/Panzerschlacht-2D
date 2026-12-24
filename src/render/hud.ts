import { SCHRIFT, UI } from './stil';
import { zeichneZeichen } from './zeichen';

function sperrung(c: CanvasRenderingContext2D, px: number): void {
  // letterSpacing gibt es nicht in jedem Browser, dann bleibt die Schrift eben enger.
  (c as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = `${px}px`;
}

/** Oben links der Wind als Bild: Pfeil in Windrichtung, länger bei mehr Wind, dahinter die Stärke. */
export function zeichneWind(c: CanvasRenderingContext2D, wind: number): void {
  const y = 46;
  const staerke = Math.abs(wind);
  c.save();
  c.globalAlpha = staerke === 0 ? 0.5 : 1;
  zeichneZeichen(c, 'wind', 50, y, 17, UI.akzent, wind < 0);
  c.fillStyle = UI.hell;
  c.font = `800 26px ${SCHRIFT}`;
  c.textAlign = 'left';
  c.textBaseline = 'middle';
  c.fillText(`${staerke}`, 78, y + 2);
  // bei Windstille kein Pfeil, sonst sieht es nach Wind aus
  if (staerke > 0) {
    const r = Math.sign(wind);
    const lang = 22 + Math.min(20, staerke) * 4;
    const x = 78 + c.measureText(`${staerke}`).width + 14 + (r < 0 ? lang : 0);
    c.fillStyle = UI.akzent;
    c.beginPath();
    c.moveTo(x, y - 3);
    c.lineTo(x + r * (lang - 14), y - 3);
    c.lineTo(x + r * (lang - 14), y - 10);
    c.lineTo(x + r * lang, y);
    c.lineTo(x + r * (lang - 14), y + 10);
    c.lineTo(x + r * (lang - 14), y + 3);
    c.lineTo(x, y + 3);
    c.closePath();
    c.fill();
  }
  c.restore();
}

/** Oben in der Mitte nur die restlichen Sekunden, zum Schluss rot. */
export function zeichneSekunden(c: CanvasRenderingContext2D, x: number, sekunden: number): void {
  c.save();
  c.textAlign = 'center';
  c.textBaseline = 'alphabetic';
  c.font = `800 44px ${SCHRIFT}`;
  c.fillStyle = 'rgba(5, 14, 27, 0.6)';
  c.fillText(`${sekunden}`, x + 2, 64);
  c.fillStyle = sekunden <= 5 ? UI.rot : UI.hell;
  c.fillText(`${sekunden}`, x, 62);
  c.restore();
}

/** Kleiner Pfeil über dem Namen des Panzers, der dran ist; wippt leicht (Spitze bei y). */
export function zeichneZugPfeil(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  farbe: string,
  tick: number,
): void {
  const ty = y + Math.sin(tick / 10) * 2.5;
  c.save();
  c.fillStyle = farbe;
  c.strokeStyle = 'rgba(5, 14, 27, 0.75)';
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(x, ty);
  c.lineTo(x - 9, ty - 11);
  c.lineTo(x + 9, ty - 11);
  c.closePath();
  c.stroke();
  c.fill();
  c.restore();
}

/** Name über einem Panzer (über dem Lebensbalken), mittig an x; am Zug heller. */
export function zeichneName(
  c: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  farbe: string,
  amZug: boolean,
): void {
  c.save();
  c.font = `800 11px ${SCHRIFT}`;
  sperrung(c, 1.5);
  c.textAlign = 'center';
  c.textBaseline = 'alphabetic';
  c.globalAlpha = amZug ? 1 : 0.9;
  c.fillStyle = 'rgba(5, 14, 27, 0.75)';
  c.fillText(text, x + 1, y + 1);
  c.fillStyle = farbe;
  c.fillText(text, x, y);
  c.restore();
}

/**
 * Schadenszahl rechts neben einem Panzer (Mitte x, Fuß y): steigt in alter Ticks um bis zu 24 Pixel
 * auf und verblasst im letzten Drittel. anteil: 0 (frisch) bis 1 (weg).
 */
export function zeichneSchadenszahl(
  c: CanvasRenderingContext2D,
  wert: number | string,
  x: number,
  y: number,
  alter: number,
  anteil: number,
  farbe: string = UI.gelb,
): void {
  const steigen = Math.min(24, alter * 0.4);
  c.save();
  c.font = `900 15px ${SCHRIFT}`;
  c.textAlign = 'left';
  c.textBaseline = 'alphabetic';
  c.globalAlpha = anteil < 2 / 3 ? 1 : Math.max(0, 3 * (1 - anteil));
  const tx = x + 20;
  const ty = y - 18 - steigen;
  c.fillStyle = 'rgba(5, 14, 27, 0.8)';
  c.fillText(`${wert}`, tx + 1, ty + 1);
  c.fillStyle = farbe;
  c.fillText(`${wert}`, tx, ty);
  c.restore();
}

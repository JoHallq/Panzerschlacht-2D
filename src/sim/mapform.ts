/**
 * Grundformen für vorgefertigte Maps (2.15): Eine Form legt auf das Höhenprofil der Hügel einen
 * großen Zug (Berg, Schlucht, Plateau …). Nur ganze Zahlen, ohne Zufall.
 */
export const MAP_FORMEN = ['frei', 'berg', 'doppelberg', 'senke', 'schlucht', 'plateau'] as const;
export type MapForm = (typeof MAP_FORMEN)[number];

/** Dreieck mit Gipfel bei Position mitte (in Promille der Breite) und Halbbreite halb: 0 bis 256. */
function huegel(u: number, mitte: number, halb: number): number {
  const d = Math.abs(u - mitte);
  if (d >= halb) return 0;
  // weich (smoothstep) von 0 am Rand bis 256 in der Mitte
  const x = Math.floor(((halb - d) * 256) / halb);
  return Math.floor((x * x * (768 - 2 * x)) / 65536);
}

/** Trapez: voll (256) bis flach, danach linear auf 0 bis rand. */
function trapez(u: number, mitte: number, flach: number, rand: number): number {
  const d = Math.abs(u - mitte);
  if (d <= flach) return 256;
  if (d >= rand) return 0;
  return Math.floor(((rand - d) * 256) / (rand - flach));
}

/**
 * Höhenänderung der Oberfläche in Pixeln an Position u (Promille der Breite, 0 bis 1000);
 * negativ heißt höher. staerke ist die größte Änderung in Pixeln.
 */
export function formVersatz(form: MapForm, u: number, staerke: number): number {
  switch (form) {
    case 'berg':
      return -Math.floor((staerke * huegel(u, 500, 260)) / 256);
    case 'doppelberg':
      return -Math.floor((staerke * Math.max(huegel(u, 300, 170), huegel(u, 700, 170))) / 256);
    case 'senke':
      return Math.floor((staerke * huegel(u, 500, 300)) / 256);
    case 'schlucht':
      return Math.floor((staerke * trapez(u, 500, 22, 52)) / 256);
    case 'plateau':
      return -Math.floor((staerke * trapez(u, 500, 190, 290)) / 256);
    default:
      return 0;
  }
}

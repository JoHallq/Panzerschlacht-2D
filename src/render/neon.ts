/** Neon-Farben aus neon() in docs/stil.html. Nur Spielobjekte leuchten, nie Gelände oder Panzer. */
export const NEON = {
  cyan: '#2af5ff',
  pink: '#ff3d8b',
  violett: '#b45cff',
  gelb: '#ffe14d',
  gruen: '#3dff9a',
} as const;

/**
 * Leuchten: `zeichne` wird mehrmals mit Schatten in Neonfarbe aufgerufen (wie feMerge in SVG).
 * `unscharf` ist in Welteinheiten. Danach sollte der Aufrufer die scharfe Form noch einmal ohne
 * Leuchten darüberzeichnen, wenn sie hell bleiben soll.
 * Muss mit einer Transformation ohne Drehung aufgerufen werden.
 */
export function leuchten(
  ctx: CanvasRenderingContext2D,
  farbe: string,
  unscharf: number,
  zeichne: () => void,
  durchgaenge = 2,
): void {
  const k = ctx.getTransform().a;
  ctx.save();
  ctx.shadowColor = farbe;
  ctx.shadowBlur = unscharf * k;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 0;
  for (let i = 0; i < durchgaenge; i++) zeichne();
  ctx.restore();
}

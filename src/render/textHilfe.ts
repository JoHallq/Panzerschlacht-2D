/** Textumbruch für die Karten und Hinweise (die Schrift muss vorher gesetzt sein). */
export function umbrechen(c: CanvasRenderingContext2D, text: string, breite: number): string[] {
  const zeilen: string[] = [];
  let zeile = '';
  for (const wort of text.split(' ')) {
    const probe = zeile ? `${zeile} ${wort}` : wort;
    if (zeile && c.measureText(probe).width > breite) {
      zeilen.push(zeile);
      zeile = wort;
    } else zeile = probe;
  }
  if (zeile) zeilen.push(zeile);
  return zeilen;
}

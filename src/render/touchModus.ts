/**
 * Touch-Modus: an, sobald ein Finger benutzt wird, aus bei Maus oder Tastatur. Nur dann gibt es die
 * Zusatzknöpfe und keine Tasten-Hinweise. Zu Beginn an, wenn der Hauptzeiger grob ist (Handy).
 */
let an = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;

export function istTouch(): boolean {
  return an;
}

export function setzeTouch(neu: boolean): void {
  an = neu;
}

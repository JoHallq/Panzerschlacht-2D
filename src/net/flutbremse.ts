/**
 * Flutbremse: begrenzt, wie viele Nachrichten eine Verbindung schicken darf. Ein richtiger Client
 * kommt auf höchstens etwa 70 pro Sekunde (sonst 15), die Grenze liegt weit darüber.
 */
export const FLUT_JE_SEKUNDE = 200;
/** So viele Nachrichten dürfen auf einmal kommen (nach einem Netzstau). */
export const FLUT_VORRAT = 600;

export class Flutbremse {
  private rest = FLUT_VORRAT;
  private zuletzt: number;

  constructor(private readonly uhr: () => number = () => performance.now()) {
    this.zuletzt = uhr();
  }

  /** Zählt eine Nachricht; false = zu viele. */
  erlaubt(): boolean {
    const jetzt = this.uhr();
    const neu = ((jetzt - this.zuletzt) / 1000) * FLUT_JE_SEKUNDE;
    this.rest = Math.min(FLUT_VORRAT, this.rest + neu);
    this.zuletzt = jetzt;
    if (this.rest < 1) return false;
    this.rest--;
    return true;
  }
}

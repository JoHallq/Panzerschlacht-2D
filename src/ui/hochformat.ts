/** Hochformat auf einem Touch-Gerät: dort wäre das Spiel winzig. Am PC zählt die Fensterform nicht. */
import { istTouch } from '../render/touchModus';

export function istHochformat(): boolean {
  return istTouch() && window.innerHeight > window.innerWidth;
}

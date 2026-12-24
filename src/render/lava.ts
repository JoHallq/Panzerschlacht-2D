/**
 * Die steigende Lava (sim/lava.ts): leuchtende Low-Poly-Wellen vor dem Gelände, halb
 * durchsichtig, damit Boden und Panzer darin zu erkennen bleiben. Die Simulation springt beim
 * Anstieg, hier steigt der Spiegel weich. Dazu die Warnung vor dem ersten Anstieg.
 * Alles nur Anzeige.
 */
import { SCHRIFT } from './stil';
import { TEXTE } from '../i18n/de';
import type { Match } from '../sim/turn';
import type { World } from '../sim/world';
import { NEON, leuchten } from './neon';

/** So schnell steigt das Bild dem Spiegel nach (Pixel pro Sekunde). */
const STEIGEN = 30;
/** Breite eines Wellenstücks und Höhe der Wellen in Pixeln. */
const STUECK = 40;
const WELLE = 5;
/** So lange steht die Warnung zu Beginn der Runde (ms). */
export const WARNUNG_MS = 3500;

export class LavaAnsicht {
  private welt: World | null = null;
  private hoehe = 0;
  private zeit = 0;
  private warnSeit = -1;

  /** Angezeigte Höhe: folgt der Simulation weich nach oben; ein neues Match beginnt ohne Anlauf. */
  stand(welt: World, jetzt: number): number {
    const ziel = welt.lava.hoehe;
    if (this.welt !== welt) {
      this.welt = welt;
      this.hoehe = ziel;
      this.warnSeit = -1;
    } else {
      const schritt = (Math.min(100, jetzt - this.zeit) / 1000) * STEIGEN;
      this.hoehe = Math.min(ziel, this.hoehe + schritt);
    }
    this.zeit = jetzt;
    return this.hoehe;
  }

  zeichne(c: CanvasRenderingContext2D, welt: World, jetzt: number): void {
    const hoehe = this.stand(welt, jetzt);
    if (hoehe <= 0) return;
    const { width: breite, height } = welt.terrain;
    const spiegel = height - hoehe;
    const punkte: [number, number][] = [];
    for (let i = 0; i * STUECK <= breite; i++) {
      const welle = Math.sin(jetzt / 450 + i * 1.7) * WELLE;
      punkte.push([i * STUECK, spiegel + welle]);
    }
    const kante = (): void => {
      c.beginPath();
      punkte.forEach(([x, y], i) => (i === 0 ? c.moveTo(x, y) : c.lineTo(x, y)));
    };
    c.save();
    const verlauf = c.createLinearGradient(0, spiegel, 0, spiegel + 160);
    verlauf.addColorStop(0, 'rgba(255, 140, 30, 0.72)');
    verlauf.addColorStop(1, 'rgba(190, 30, 20, 0.78)');
    c.fillStyle = verlauf;
    kante();
    c.lineTo(breite, height);
    c.lineTo(0, height);
    c.closePath();
    c.fill();
    // Dreiecke unter der Oberfläche, im Low-Poly-Stil
    for (let i = 0; i + 1 < punkte.length; i++) {
      const [x0, y0] = punkte[i]!;
      const [x1, y1] = punkte[i + 1]!;
      const tief = 16 + 10 * Math.sin(jetzt / 900 + i * 2.3);
      c.fillStyle = i % 2 === 0 ? 'rgba(255, 190, 60, 0.35)' : 'rgba(255, 90, 20, 0.35)';
      c.beginPath();
      c.moveTo(x0, y0);
      c.lineTo(x1, y1);
      c.lineTo((x0 + x1) / 2, Math.max(y0, y1) + tief);
      c.closePath();
      c.fill();
    }
    // unten abdunkeln, damit die Leiste davor lesbar bleibt
    const unten = c.createLinearGradient(0, height - 120, 0, height - 60);
    unten.addColorStop(0, 'rgba(2, 3, 10, 0)');
    unten.addColorStop(1, 'rgba(2, 3, 10, 0.6)');
    c.fillStyle = unten;
    c.fillRect(0, Math.max(spiegel + WELLE, height - 120), breite, 120);
    c.strokeStyle = '#ffd23f';
    c.lineWidth = 3;
    leuchten(c, '#ff6a1a', 14, () => {
      kante();
      c.stroke();
    });
    c.restore();
  }

  /** „LAVA STEIGT“: kurz zu Beginn der Runde vor dem ersten Anstieg, blinkend. */
  warnung(c: CanvasRenderingContext2D, match: Match, jetzt: number): void {
    const ab = match.world.lava.ab;
    if (ab <= 0 || match.round !== ab - 1 || match.phase === 'over') return;
    if (this.warnSeit < 0) this.warnSeit = jetzt;
    const alter = jetzt - this.warnSeit;
    if (alter > WARNUNG_MS) return;
    c.save();
    c.font = `800 44px ${SCHRIFT}`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.globalAlpha = alter % 600 < 420 ? 1 : 0.45;
    c.fillStyle = NEON.gelb;
    const x = match.world.terrain.width / 2;
    leuchten(c, '#ff6a1a', 18, () => c.fillText(TEXTE.lavaSteigt, x, 150));
    c.fillText(TEXTE.lavaSteigt, x, 150);
    c.restore();
  }
}

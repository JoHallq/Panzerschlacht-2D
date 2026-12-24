/**
 * Wühlmaus-Reihe: schmaler, spitzer dunkler Strich wie ein Torpedo, etwa einen Panzer lang. In der
 * Luft trägt er einen hellen Rand, sonst sähe man ihn vor dem Himmel nicht; die feine Punktlinie
 * dahinter kommt aus render/schweif.ts. Dazu die Markierung der Untergrundbewegung.
 */
import { SUB_ONE, type Projectile } from '../../sim/projectile';

const LAENGE = 14;

export function zeichneWuehlmaus(c: CanvasRenderingContext2D, p: Projectile, tick: number): void {
  const x = p.x / SUB_ONE;
  const y = p.y / SUB_ONE;
  c.save();
  c.lineJoin = 'round';
  if (p.st['wuehlen.aktiv'] !== 1) {
    // die Markierung wühlt nicht: ein blinkendes Leuchtsignal
    c.fillStyle = '#ffffff';
    c.strokeStyle = '#2479d4';
    c.lineWidth = 2;
    c.beginPath();
    c.arc(x, y, 4, 0, Math.PI * 2);
    c.fill();
    c.stroke();
    c.globalAlpha = tick % 12 < 6 ? 0.9 : 0.35;
    c.beginPath();
    c.arc(x, y, 9, 0, Math.PI * 2);
    c.stroke();
    c.restore();
    return;
  }
  const len = Math.hypot(p.vx, p.vy) || 1;
  const dx = p.vx / len;
  const dy = p.vy / len;
  const unter = p.st['wuehlen.unter'] === 1;
  // unter der Erde ein spitz zulaufender schwarzer Strich, etwas länger
  const hinten = unter ? LAENGE * 1.7 : LAENGE;
  c.beginPath();
  c.moveTo(x + dx * LAENGE, y + dy * LAENGE);
  c.lineTo(x - dy * 2.6, y + dx * 2.6);
  c.lineTo(x - dx * hinten, y - dy * hinten);
  c.lineTo(x + dy * 2.6, y - dx * 2.6);
  c.closePath();
  c.strokeStyle = unter ? 'rgba(188, 216, 245, 0.35)' : '#bcd8f5';
  c.lineWidth = 1.4;
  c.stroke();
  c.fillStyle = '#05070c';
  c.fill();
  c.restore();
}

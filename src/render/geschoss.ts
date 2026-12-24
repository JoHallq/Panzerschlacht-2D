/**
 * Geschosse im Flug: Form und Farbe je Waffe aus sim/weapons/geschosse.ts, damit man sie ab dem
 * Abschuss erkennt. Jede Form ist einmal vorgezeichnet (mit Leuchten) und wird als Bild gesetzt;
 * das ist viel billiger als shadowBlur pro Geschoss.
 */
import { TEIL, vollerRadius } from '../sim/kontakt';
import { SUB_ONE, type Projectile } from '../sim/projectile';
import { weapon } from '../sim/weapons';
import {
  GROESSEN,
  familienGroesse,
  geschossBild,
  type Form,
  type GeschossBild,
  type Schweif,
} from '../sim/weapons/geschosse';
import { geschossZeichner } from './effekte';
import { FORMEN, type BildForm } from './geschossFormen';
import { NEON } from './neon';
import { feldFarbe } from './objekte';
import { zeichneSchweif } from './schweif';
import { zeichneWaffenIcon } from './waffenIcons';

/** Halbe Bildgröße in Radien: Platz für Spitzen und Leuchten. */
const RAND = 2.6;
/** So schnell trudeln Formen mit Haltung 'dreh' (Bogenmaß pro Tick). */
const TRUDELN = 0.13;
const BILDER_MAX = 200;
/** Alles außer Kugeln ragt etwas über den Kreis hinaus, sonst erkennt man kleine Formen nicht. */
const UEBERSTAND = 1.3;
/** Die große Granate am Ende des Ananasregens ist 1,5 Panzer groß (nur Anzeige). */
const RIESE = 22;
/** Lichtbalken des Kehrbesens: mehrere Panzer lang, 2/3 Panzer hoch. */
const BALKEN = { laenge: 110, hoehe: 8 };

const bilder = new Map<string, HTMLCanvasElement>();
const tabelle = new Map<number, GeschossBild>();

function bildDerWaffe(id: number): GeschossBild {
  let b = tabelle.get(id);
  if (!b) tabelle.set(id, (b = geschossBild(weapon(id))));
  return b;
}

function vorzeichnen(form: BildForm, farbe: string, px: number) {
  const schluessel = `${form}|${farbe}|${px}`;
  let bild = bilder.get(schluessel);
  if (bild) return bild;
  bild = document.createElement('canvas');
  bild.width = bild.height = px;
  const g = bild.getContext('2d');
  if (!g) return bild;
  const m = px / 2;
  const hof = g.createRadialGradient(m, m, 0, m, m, m);
  hof.addColorStop(0, farbe);
  hof.addColorStop(1, 'rgba(0, 0, 0, 0)');
  g.globalAlpha = 0.5;
  g.fillStyle = hof;
  g.beginPath();
  g.arc(m, m, m, 0, Math.PI * 2);
  g.fill();
  g.globalAlpha = 1;
  g.translate(m, m);
  g.scale(m / RAND, m / RAND);
  FORMEN[form].zeichne(g, farbe);
  if (bilder.size >= BILDER_MAX) bilder.clear();
  bilder.set(schluessel, bild);
  return bild;
}

/** Malt eine Form mit Radius r um (x, y), gedreht um `winkel`. */
export function zeichneForm(
  c: CanvasRenderingContext2D,
  form: BildForm,
  farbe: string,
  x: number,
  y: number,
  r: number,
  winkel: number,
): void {
  const halb = r * RAND;
  const px = Math.max(8, 2 * Math.ceil(halb * c.getTransform().a));
  const bild = vorzeichnen(form, farbe, px);
  c.save();
  c.translate(x, y);
  c.rotate(winkel);
  c.drawImage(bild, -halb, -halb, halb * 2, halb * 2);
  c.restore();
}

/** Form des Geschosses gerade jetzt: Teile, Schalen und Bomben haben oft eine andere. */
function formVon(p: Projectile, b: GeschossBild): Form {
  if (p.st['rutschen.schale'] === 1) return 'schale';
  const teil = p.st[TEIL] || p.st['leuchtsignal.bombe'] === 1 || p.st['waagerecht.teil'];
  if (teil && b.teil) return b.teil;
  return b.form;
}

/** Schweif des Geschosses gerade jetzt; Bomben von oben ziehen eine Lichtsäule. */
function schweifVon(p: Projectile, b: GeschossBild): Schweif | undefined {
  if (p.st['leuchtsignal.bombe'] === 1 && !p.st[TEIL]) return { art: 'saeule', farbe: b.farbe };
  // unter der Erde und als Balken keiner
  if (p.st['wuehlen.unter'] === 1 && b.schweif?.art === 'punkte') return undefined;
  if (p.st['waagerecht.teil'] || p.st['spuernase.fertig'] === 1) return undefined;
  return p.st[TEIL] ? (b.teilSchweif ?? b.schweif) : b.schweif;
}

/** Waagerechter Lichtbalken, der nach hinten durchsichtig ausläuft. */
function zeichneBalken(c: CanvasRenderingContext2D, p: Projectile, x: number, y: number): void {
  const dir = p.vx < 0 ? -1 : 1;
  const laenge = Math.min(BALKEN.laenge, Math.abs(x - (p.st['waagerecht.x0'] ?? p.trail[0]!)) + 6);
  const g = c.createLinearGradient(x, 0, x - dir * laenge, 0);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(1, 'rgba(255, 255, 255, 0)');
  c.save();
  c.fillStyle = g;
  const links = dir > 0 ? x - laenge : x;
  c.globalAlpha = 0.35;
  c.fillRect(links, y - BALKEN.hoehe, laenge, BALKEN.hoehe * 2);
  c.globalAlpha = 1;
  c.fillRect(links, y - BALKEN.hoehe / 2, laenge, BALKEN.hoehe);
  c.restore();
}

/** Anzeige-Radius: startet klein, ein rollender Schneeball wächst mit seinem Schaden. */
function anzeigeRadius(p: Projectile): number {
  let r = p.st['leuchtsignal.riese'] === 1 ? RIESE : vollerRadius(p);
  const endwert = p.st['rollen.schaden'];
  if (endwert && p.st['rollen.dir']) r *= 0.5 + (0.9 * p.damage) / endwert;
  return Math.min(r, 2.5 + p.age * 2);
}

/** Ein Geschoss im Flug; hat ein x2- oder x3-Feld es verstärkt, trägt es dessen Farbe als Ring. */
export function zeichneGeschoss(c: CanvasRenderingContext2D, p: Projectile, tick: number): void {
  c.save();
  zeichneOhneBoost(c, p, tick);
  c.restore();
  if (p.boost <= 1) return;
  c.save();
  c.strokeStyle = feldFarbe(p.boost);
  c.lineWidth = 1.6;
  c.setLineDash([3, 2]);
  c.beginPath();
  c.arc(p.x / SUB_ONE, p.y / SUB_ONE, anzeigeRadius(p) + 2.5, 0, Math.PI * 2);
  c.stroke();
  c.restore();
}

function zeichneOhneBoost(c: CanvasRenderingContext2D, p: Projectile, tick: number): void {
  const w = weapon(p.weapon);
  const b = bildDerWaffe(p.weapon);
  const r = anzeigeRadius(p);
  const x = p.x / SUB_ONE;
  // läuft es am Boden, steht p.y direkt darüber: der Kreis liegt auf
  const amBoden = p.st['rollen.an'] === 1 || p.st['rutschen.an'] === 1;
  // die Riesengranate ist größer als ihr Kreis: sie sitzt mit der Unterkante auf
  const riese = p.st['leuchtsignal.riese'] === 1 ? Math.max(0, r - vollerRadius(p)) : 0;
  const y = p.y / SUB_ONE - (amBoden ? r - 1 : riese);
  // Suchschüsse der Spürnase sind blass
  if (p.st['spuernase.such'] === 1) c.globalAlpha = p.st['spuernase.fertig'] === 1 ? 0.15 : 0.45;
  const schweif = schweifVon(p, b);
  if (schweif) zeichneSchweif(c, p, x, y, r, schweif);
  const form = formVon(p, b);
  if (form === 'eigen') {
    const k = GROESSEN[b.groesse] / GROESSEN[familienGroesse(w.familie)];
    c.save();
    c.translate(x, y);
    c.scale(k, k);
    c.translate(-x, -y);
    geschossZeichner((w.bausteine ?? []).map((a) => a.art))?.(c, p, tick);
    c.restore();
    return;
  }
  if (form === 'balken') {
    zeichneBalken(c, p, x, y);
    return;
  }
  const haltung = FORMEN[form].haltung;
  // amBoden: Drehung passt zum Weg, das Geschoss rollt wirklich
  let winkel = 0;
  if (haltung === 'flug') winkel = Math.atan2(p.vy, p.vx);
  else if (haltung === 'dreh')
    winkel = p.st['rollen.dir'] ? x / r : p.age * TRUDELN * (p.vx < 0 ? -1 : 1);
  zeichneForm(c, form, b.farbe, x, y, form === 'kugel' ? r : r * UEBERSTAND, winkel);
  // Markierung eines Leuchtsignals: blinkender Ring
  if (!p.st['leuchtsignal.bombe'] && w.bausteine?.some((k) => k.art === 'leuchtsignal')) {
    c.save();
    c.strokeStyle = NEON.gelb;
    c.lineWidth = 1.2;
    c.globalAlpha = tick % 12 < 6 ? 0.9 : 0.35;
    c.beginPath();
    c.arc(x, y, r + 4, 0, Math.PI * 2);
    c.stroke();
    c.restore();
  }
}

/** Bild einer Waffe für Leiste und Forschung: Symbol auf einem Quadrat in der Farbe der Reihe. */
export function zeichneWaffenBild(
  c: CanvasRenderingContext2D,
  waffe: number,
  x: number,
  y: number,
  r: number,
): void {
  const w = weapon(waffe);
  const b = bildDerWaffe(waffe);
  if (zeichneWaffenIcon(c, w.name, b.reihe ?? b.farbe, x, y, r)) return;
  // ohne Symbol (Schmied): so sieht das Geschoss im Flug nach rechts oben aus
  const st: Record<string, number> = {};
  const p: Projectile = {
    owner: 0,
    weapon: waffe,
    x: 0,
    y: 0,
    vx: SUB_ONE * 2,
    vy: -SUB_ONE,
    wait: 0,
    age: 0,
    leftOwner: true,
    gravity: true,
    windproof: true,
    bouncesLeft: 0,
    startX: 0,
    radius: 0,
    damage: 0,
    damageFar: 0,
    terrain: 'none',
    boost: 1,
    st,
    trail: [],
  };
  c.save();
  c.translate(x, y);
  c.scale(r / 9, r / 9);
  geschossZeichner((w.bausteine ?? []).map((k) => k.art))?.(c, p, 0);
  c.restore();
}

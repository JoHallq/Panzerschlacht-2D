/**
 * Map-Editor: Layout der Knöpfe und Zeichnen. Oben die Werkzeuge und die Speicherplätze, darunter
 * die ganze Fläche zum Malen.
 */
import { CREATOR_TEXTE } from '../i18n/creator';
import { EDITOR_TEXTE as T } from '../i18n/editor';
import { PROFIL_PUNKTE, PROFIL_SCHRITT, hoeheBei } from '../sim/mapProfil';
import { MAPS, mapAusCode, profilDerMap } from '../sim/maps';
import { ROCK_H, WORLD_H, WORLD_W } from '../sim/terrain';
import { Hintergrund } from './background';
import { BIOME } from './biom';
import { text } from './creator';
import { knopfBei, zeichneKnopf, type Knopf } from './menu';
import type { Feld } from './panelLayout';

/** Ab dieser Höhe wird gemalt; darüber liegen die Knöpfe. */
export const MAL_AB_Y = 200;

const PLATZ_X = 20;
const PLATZ_SCHRITT = 164;
const PLATZ_Y = 82;
const PLATZ_B = 150;
const PLATZ_H = 76;

export interface EditorKnopfZustand {
  plaetze: readonly (string | null)[];
  bestaetigen: number;
  kopiert: boolean;
  ungueltig: boolean;
}

export function editorKnoepfe(z: EditorKnopfZustand): Knopf[] {
  const oben = (id: string, x: number, b: number, t: string): Knopf =>
    knopfBei(id, x, 18, b, 50, t);
  const knoepfe = [
    oben('zurueck', 20, 140, T.zurueck),
    oben('werkzeug:frei', 200, 110, T.werkzeuge.frei),
    oben('werkzeug:linie', 318, 110, T.werkzeuge.linie),
    oben('werkzeug:glaetten', 436, 140, T.werkzeuge.glaetten),
    oben('rueckgaengig', 616, 180, T.rueckgaengig),
    oben('leeren', 804, 130, T.leeren),
    oben('vorlage:-', 974, 44, '‹'),
    oben('vorlage:+', 1238, 44, '›'),
    knopfBei('kopieren', 1014, 94, 176, 52, z.kopiert ? T.kopiert : T.kopieren),
    knopfBei('uebernehmen', 1390, 94, 190, 52, T.uebernehmen),
  ];
  if (
    typeof navigator !== 'undefined' &&
    navigator.clipboard &&
    'readText' in navigator.clipboard
  ) {
    const t = z.ungueltig ? T.ungueltig : T.einfuegen;
    knoepfe.push(knopfBei('einfuegen', 1202, 94, 176, 52, t));
  }
  z.plaetze.forEach((code, i) => {
    const x = PLATZ_X + i * PLATZ_SCHRITT;
    knoepfe.push(knopfBei(`platz:${i}`, x, PLATZ_Y, PLATZ_B, PLATZ_H, code ? '' : T.leer));
    if (code) {
      const t = z.bestaetigen === i ? T.sicher : T.ueberschreiben;
      knoepfe.push(knopfBei(`ueberschreiben:${i}`, x, PLATZ_Y + PLATZ_H + 6, PLATZ_B, 28, t));
    }
  });
  return knoepfe;
}

/** Was das Bild vom Editor wissen muss. */
export interface EditorAnsicht {
  profil: readonly number[];
  werkzeug: string;
  plaetze: readonly (string | null)[];
  vorlage: number;
  kannZurueck: boolean;
}

/** Die Fläche unter dem Profil als Pfad im Feld f (die ganze Welt passt hinein). */
function pfad(c: CanvasRenderingContext2D, profil: readonly number[], f: Feld): void {
  c.beginPath();
  c.moveTo(f.x, f.y + f.h);
  for (let i = 0; i < PROFIL_PUNKTE; i++) {
    const x = i * PROFIL_SCHRITT;
    c.lineTo(f.x + (x / WORLD_W) * f.b, f.y + (hoeheBei(profil, x) / WORLD_H) * f.h);
  }
  c.lineTo(f.x + f.b, f.y + f.h);
  c.closePath();
}

export class EditorBild {
  private readonly hintergrund = new Hintergrund(WORLD_W, WORLD_H);
  private readonly vorschau = new Map<string, number[]>();

  zeichne(
    c: CanvasRenderingContext2D,
    a: EditorAnsicht,
    knoepfe: readonly Knopf[],
    hover: string | null,
  ): void {
    this.hintergrund.draw(c, c.getTransform().a);
    this.zeichneGelaende(c, a.profil);

    for (const k of knoepfe) {
      const [was, wert] = k.id.split(':');
      const aus = k.id === 'rueckgaengig' && !a.kannZurueck;
      c.save();
      if (aus) c.globalAlpha = 0.4;
      zeichneKnopf(c, k, {
        hover: !aus && hover === k.id,
        voll: k.id === 'uebernehmen' || (was === 'werkzeug' && wert === a.werkzeug),
        groesse: k.text.length > 1 ? (was === 'ueberschreiben' ? 13 : 15) : 24,
      });
      c.restore();
      const code = was === 'platz' ? a.plaetze[Number(wert)] : null;
      if (code) this.zeichnePlatz(c, k.feld, code);
    }
    const name = a.vorlage < 0 ? T.vorlage : CREATOR_TEXTE.mapNamen[MAPS[a.vorlage]!.id]!;
    text(c, name, 1128, 43, 16, '#dfe6f5', 'center', 0.9);
  }

  private zeichnePlatz(c: CanvasRenderingContext2D, f: Feld, code: string): void {
    let profil = this.vorschau.get(code);
    if (!profil) {
      const wahl = mapAusCode(code);
      if (!wahl) return;
      profil = profilDerMap(wahl);
      this.vorschau.set(code, profil);
    }
    c.save();
    pfad(c, profil, { x: f.x + 6, y: f.y + 6, b: f.b - 12, h: f.h - 12 });
    c.fillStyle = BIOME.normal.boden;
    c.fill();
    c.strokeStyle = BIOME.normal.kante;
    c.lineWidth = 1.5;
    c.stroke();
    c.restore();
  }

  /** Immer die schlichte Fläche ohne Tiefenverlauf, beim Ziehen wie danach. */
  private zeichneGelaende(c: CanvasRenderingContext2D, profil: readonly number[]): void {
    c.save();
    pfad(c, profil, { x: 0, y: 0, b: WORLD_W, h: WORLD_H });
    c.fillStyle = BIOME.normal.boden;
    c.fill();
    c.strokeStyle = BIOME.normal.kante;
    c.lineWidth = 3;
    c.stroke();
    c.fillStyle = '#3b3c46';
    c.fillRect(0, WORLD_H - ROCK_H, WORLD_W, ROCK_H);
    c.restore();
  }
}

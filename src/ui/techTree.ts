/**
 * Bildschirm „Tech-Tree“ (4.4): hält das Profil, vergibt Punkte und setzt zurück. Zeichnen und
 * Layout stehen in render/techTree.ts. Jede Änderung wird sofort im Profil gespeichert.
 */
import { speichereProfil, type Profil } from '../profil/profil';
import { verfuegbarePunkte } from '../profil/techtreePunkte';
import { AESTE, techTreeKnoepfe, techTreeLayout, zeichneTechTree } from '../render/techTree';
import type { Knopf } from '../render/menu';
import { AST_MAX } from '../sim/techtree';

export type TechTreeAktion = 'zurueck' | null;

export class TechTreeScreen {
  private readonly layout = techTreeLayout();

  constructor(readonly profil: Profil) {}

  knoepfe(): Knopf[] {
    return techTreeKnoepfe(this.layout);
  }

  verfuegbar(): number {
    return verfuegbarePunkte(this.profil);
  }

  klick(id: string): TechTreeAktion {
    if (id === 'zurueck') return 'zurueck';
    if (id === 'zuruecksetzen') {
      // gibt alle Punkte kostenlos zurück (Annahme im Bauplan)
      this.profil.techtree = { chassis: 0, ketten: 0, waffe: 0 };
      speichereProfil(this.profil);
      return null;
    }
    const ast = AESTE.find((a) => id === `ast:${a}`);
    if (ast && this.profil.techtree[ast] < AST_MAX && this.verfuegbar() > 0) {
      this.profil.techtree[ast]++;
      speichereProfil(this.profil);
    }
    return null;
  }

  taste(key: string): TechTreeAktion {
    if (key === 'Escape' || key === 'Backspace') return 'zurueck';
    return null;
  }

  zeichne(c: CanvasRenderingContext2D, hover: string | null): void {
    zeichneTechTree(
      c,
      this.layout,
      { punkte: { ...this.profil.techtree }, verfuegbar: this.verfuegbar() },
      hover,
    );
  }
}

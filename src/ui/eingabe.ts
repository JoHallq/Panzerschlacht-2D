import { knopfTreffer } from '../render/menu';
import { setzeTouch } from '../render/touchModus';
import { MENUE_PUNKTE, type MenuePunkt } from '../render/home';
import { imRaster } from '../render/waffenRaster';
import { waffenListe } from '../sim/vorrat';
import type { Stage } from '../render/stage';
import type { App, Bildschirm } from './app';
import { mausImMatch } from './eingabeMaus';
import { bildschirmKnoepfe, knopfGeklickt, tasteImMenue } from './eingabeBildschirme';
import { malGriff, zielGriff } from './griffe';
import { istHochformat } from './hochformat';
import { rasterVon } from './leiste';
import { Tastatur, textfeld } from './tastatur';
import { fingerGriff } from './touch';
import { FINGER_PX, TIPP_PX } from './touchLogik';
import { abstand, Zeiger, type Griff, type Punkt } from './zeiger';

/** Maus, Finger und Tastatur: je nach Bildschirm Knopf-Klicks, Zielen und Tasten. */
export class Eingabe {
  readonly zeiger = new Zeiger();
  private readonly tastatur: Tastatur;
  private bildschirm: Bildschirm;
  /** Wo jeder Finger aufgesetzt hat (für das Textfeld beim Loslassen). */
  private readonly starts = new Map<number, { w: Punkt; bildschirm: Bildschirm }>();

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly stage: Stage,
    private readonly app: App,
  ) {
    this.tastatur = new Tastatur(app, stage);
    this.bildschirm = app.bildschirm;
  }

  /** Alle Ereignisse anmelden. */
  anmelden(): void {
    const { canvas, app } = this;
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    canvas.addEventListener('pointerdown', (e) => this.zeigerUnten(e));
    window.addEventListener('pointermove', (e) => this.zeigerBewegt(e));
    window.addEventListener('pointerup', (e) => this.zeigerOben(e));
    window.addEventListener('pointercancel', (e) => {
      this.starts.delete(e.pointerId);
      this.zeiger.brichAb(e.pointerId);
    });
    // Zoom-Gesten von iOS-Safari, die touch-action nicht abfängt
    window.addEventListener('gesturestart', (e) => e.preventDefault());
    // Mausrad über dem Waffen-Raster blättert die Zeilen
    canvas.addEventListener(
      'wheel',
      (e) => {
        if (app.bildschirm !== 'match') return;
        const w = this.stage.zuWelt(e.clientX, e.clientY);
        const t = app.match.world.tank(app.spieler.lokal)!;
        if (app.spieler.leisteOffen !== 'waffen' || !imRaster(rasterVon(app, t), w.x, w.y)) return;
        app.spieler.waffenBlaettern(e.deltaY > 0 ? 1 : -1, waffenListe(t).length);
        e.preventDefault();
      },
      { passive: false },
    );
    window.addEventListener('keydown', (e) => this.tasteUnten(e));
    // Map-Code im Game Creator, Match-Code im Online-Menü und Map-Code in der Lobby einfügen (Strg+V)
    window.addEventListener('paste', (e) => {
      // im versteckten Feld der Bildschirmtastatur meldet es sich als Eingabe
      if (e.target === this.tastatur.feld) return;
      const text = e.clipboardData?.getData('text') ?? '';
      if (app.bildschirm === 'match') app.chat?.einfuegen(text);
      else if (app.bildschirm === 'creator') app.creator?.einfuegen(text);
      else if (app.bildschirm === 'editor') app.editor?.einfuegen(text);
      else if (app.bildschirm === 'profil') app.profilScreen?.einfuegen(text);
      else if (app.bildschirm === 'forschung') app.forschung?.einfuegen(text);
      else if (app.bildschirm === 'online') app.onlineMenue?.einfuegen(text);
      else if (app.bildschirm === 'lobby') app.lobby?.einfuegen(text);
    });
    window.addEventListener('keyup', (e) => {
      app.spieler.gedrueckt.delete(e.key.toLowerCase());
    });
    // Fenster verlassen: alles loslassen und im Match automatisch pausieren
    window.addEventListener('blur', () => {
      this.loslassen();
      app.spieler.gedrueckt.clear();
      // online läuft das Match weiter, ein Menü beim Fensterwechsel stört nur
      if (app.art !== 'online') app.pausieren();
    });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.loslassen();
    });
  }

  /** Je Bild: gehaltene Knöpfe, langer Druck, Tastatur; beim Bildschirmwechsel loslassen. */
  takt(jetzt: number): void {
    if (this.app.bildschirm !== this.bildschirm) {
      this.bildschirm = this.app.bildschirm;
      this.loslassen();
    }
    this.zeiger.takt(jetzt);
    this.tastatur.takt();
  }

  private loslassen(): void {
    this.starts.clear();
    this.zeiger.brichAlleAb();
  }

  private zeigerUnten(e: PointerEvent): void {
    const finger = e.pointerType !== 'mouse';
    setzeTouch(finger);
    const w = this.stage.zuWelt(e.clientX, e.clientY);
    if (!finger) {
      this.mausUnten(e, w);
      return;
    }
    e.preventDefault();
    if (istHochformat()) return;
    this.canvas.setPointerCapture?.(e.pointerId);
    this.starts.set(e.pointerId, { w, bildschirm: this.app.bildschirm });
    const griff = fingerGriff(this.app, this.zeiger, w, this.stage.scale);
    if (griff) this.zeiger.nimm(e.pointerId, griff, performance.now());
  }

  private mausUnten(e: PointerEvent, w: Punkt): void {
    const { app } = this;
    if (e.button === 2 && app.bildschirm === 'forschung') {
      const k = knopfTreffer(bildschirmKnoepfe(app), w.x, w.y);
      if (k) app.forschung?.rechtsklick(k.id);
      return;
    }
    if (e.button !== 0) return;
    const k = knopfTreffer(bildschirmKnoepfe(app), w.x, w.y);
    if (k) {
      knopfGeklickt(app, k.id);
      return;
    }
    // Ziehen mit der Maus: zielen oder im Map-Editor malen
    let griff: Griff | null = null;
    if (app.bildschirm === 'match' && mausImMatch(app, w)) griff = zielGriff(app);
    else if (app.bildschirm === 'editor') griff = malGriff(app, w);
    if (griff) this.zeiger.nimm(e.pointerId, griff, performance.now());
  }

  private zeigerBewegt(e: PointerEvent): void {
    const { app } = this;
    const w = this.stage.zuWelt(e.clientX, e.clientY);
    this.zeiger.bewege(e.pointerId, w);
    if (e.pointerType !== 'mouse') return;
    setzeTouch(false);
    app.hover = knopfTreffer(bildschirmKnoepfe(app), w.x, w.y)?.id ?? null;
    if (app.bildschirm === 'home' && MENUE_PUNKTE.includes(app.hover as MenuePunkt)) {
      app.startWahl = app.hover as MenuePunkt;
    }
    this.canvas.style.cursor = app.hover ? 'pointer' : '';
  }

  private zeigerOben(e: PointerEvent): void {
    const w = this.stage.zuWelt(e.clientX, e.clientY);
    const chatWarOffen = this.app.chat?.offen === true;
    this.zeiger.hebe(e.pointerId, w);
    const start = this.starts.get(e.pointerId);
    this.starts.delete(e.pointerId);
    // der Chat-Knopf öffnet gleich die Tastatur
    if (start && !chatWarOffen && this.app.chat?.offen) {
      this.tastatur.zeigen();
      return;
    }
    // ein Tippen, das erst hierher geführt hat, soll nicht gleich die Tastatur öffnen
    if (start?.bildschirm === this.app.bildschirm) this.textfeldAntippen(start.w, w);
  }

  /** Auf das Textfeld getippt: Bildschirmtastatur auf (muss direkt in der Geste sein), sonst zu. */
  private textfeldAntippen(start: Punkt, ende: Punkt): void {
    const f = textfeld(this.app);
    const scale = this.stage.scale;
    const getippt = Math.hypot(ende.x - start.x, ende.y - start.y) <= TIPP_PX / scale;
    if (!getippt) return;
    const frei = !knopfTreffer(bildschirmKnoepfe(this.app), ende.x, ende.y);
    const trifft =
      f &&
      (abstand(f, ende.x, ende.y) === 0 ||
        (frei && abstand(f, ende.x, ende.y) <= FINGER_PX / scale));
    if (trifft) this.tastatur.zeigen();
    else this.tastatur.verstecken();
  }

  private tasteUnten(e: KeyboardEvent): void {
    // Tasten aus dem versteckten Feld verarbeitet die Bildschirmtastatur selbst
    if (e.target === this.tastatur.feld) return;
    if (e.key !== 'Unidentified') setzeTouch(false);
    const taste = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (tasteImMenue(this.app, e, taste)) e.preventDefault();
  }
}

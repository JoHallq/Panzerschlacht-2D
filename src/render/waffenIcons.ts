/**
 * Symbole der Waffen für Leiste und Forschung (Spalte „Icon“ der Waffenliste, 24.12.): weiß und
 * grau auf einem Quadrat in der Farbe der Reihe. Jedes Symbol malt in das Feld von -1 bis 1.
 * Der Schmied hat keins, dort zeigt geschoss.ts das Männchen.
 */
import {
  type C,
  W,
  G,
  D,
  S,
  kreis,
  ring,
  linie,
  flaeche,
  pfad,
  strich,
  viele,
  DREI,
  FUENF,
  reihe,
  rund,
  sprungspur,
  gitterkugel,
  schaufel,
  wellen,
  viertel,
  pfeilLinks,
  funkeln,
  kreuz,
  stachelkugel,
  schweifkugeln,
  block,
  torpedo,
  messlinie,
  banane,
  schieber,
  pistole,
  schlange,
  haufen,
} from './iconTeile';

export const WAFFEN_ICONS: Record<string, (c: C) => void> = {
  Knallerbse: (c) => kreis(c, 0, 0, 0.28),
  Kanonenkugel: (c) => kreis(c, 0, 0, 0.46),
  Brummbrocken: (c) => kreis(c, 0, 0, 0.68),
  'Dicker Brummer': (c) => kreis(c, 0, 0, 0.95),
  Dreierpack: (c) => viele(c, 0.32, DREI),
  Handvoll: (c) => viele(c, 0.27, FUENF),
  Elferrat: (c) =>
    viele(c, 0.19, [...reihe(4, -0.55, 0.5), ...reihe(3, 0, 0.5), ...reihe(4, 0.55, 0.5)]),
  Kugelregen: (c) => {
    for (let i = -2; i <= 2; i++) viele(c, 0.13, reihe(5, i * 0.4, 0.4));
  },
  Hüpfer: (c) => sprungspur(c, [-0.85, -0.5, -0.1, 0.75, 0.65, -0.45]),
  Dreisprung: (c) => sprungspur(c, [-0.9, -0.6, -0.55, 0.75, -0.15, -0.5, 0.25, 0.75, 0.65, -0.45]),
  Gummiknall: (c) =>
    sprungspur(
      c,
      [-0.95, 0.3, -0.75, 0.75, -0.55, 0.1, -0.3, 0.75, -0.05, -0.2, 0.25, 0.75, 0.65, -0.55],
    ),
  'Flummi-Finale': (c) => {
    const p = Array.from({ length: 15 }, (_, i) => [-0.95 + i * 0.115, i % 2 ? 0.7 : -0.5]);
    sprungspur(c, p.flat());
  },
  Beule: (c) => pfad(c, 'M-.85.6C-.45.55-.45-.35 0-.35S.45.55.85.6Z'),
  Riesenbeule: (c) => {
    pfad(c, 'M-1 .75C-.55.7-.55-.4 0-.4S.55.7 1 .75Z');
    strich(c, 'M-.7-.2Q0-1.25.7-.2', 0.13, G);
  },
  Erbsenpistole: (c) => pistole(c, 0.8, false),
  Spatzenschreck: (c) => pistole(c, 0.92, true),
  Wüstenfalke: (c) => {
    pistole(c, 1.08, true);
    flaeche(c, [-0.3, -0.75, 0.95, -0.75, 0.95, -0.55, -0.3, -0.55], G);
  },
  Rinnsal: (c) => wellen(c, 1),
  Bächlein: (c) => wellen(c, 2),
  Strömung: (c) => wellen(c, 3),
  Sintflut: (c) =>
    pfad(c, 'M-.95.8C-.7-.3-.1-.95.8-.6C.3-.5.1-.1.35.15C.5.3.75.25.9.1C.95.5.8.7.6.8Z'),
  Dauerfeuer: (c) => schweifkugeln(c, reihe(3, -0.4, 0.62), 0.25, 1.2),
  Schrotladung: (c) =>
    schweifkugeln(c, [...reihe(3, -0.6, 0.62), ...reihe(2, 0.25, 0.62)], 0.21, 0.65),
  Salvenspucker: (c) =>
    schweifkugeln(c, [...reihe(3, -0.6, 0.62), ...reihe(3, 0.25, 0.62)], 0.21, 0.65),
  Kugelmühle: (c) => {
    for (const d of [-0.3, 0, 0.3]) linie(c, [-0.55 + d, 0.35 + d, 0.6 + d, -0.8 + d], 0.17);
    linie(c, [-0.85, 0.15, -0.15, 0.85], 0.32, G);
    linie(c, [-0.1, -0.6, 0.6, 0.1], 0.13, G);
  },
  Adlerauge: kreuz,
  Maulwurfsauge: (c) => {
    kreuz(c);
    c.globalAlpha *= 0.75;
    block(c, 0.08);
  },
  Spürnase: (c) => {
    kreuz(c);
    ring(c, 0, 0, 0.32, 0.1);
  },
  Ananas: (c) => gitterkugel(c, 0, 0, 0.8),
  'Ananas-Trio': (c) => DREI.forEach(([x, y]) => gitterkugel(c, x, y, 0.42)),
  Obstsalat: (c) => FUENF.forEach(([x, y]) => gitterkugel(c, x, y, 0.32)),
  Ananasregen: (c) => {
    flaeche(c, [-0.3, -1, 0.3, -1, 0.95, 0.95, -0.95, 0.95], D);
    gitterkugel(c, 0, -0.3, 0.27);
    gitterkugel(c, -0.42, 0.45, 0.3);
    gitterkugel(c, 0.42, 0.45, 0.3);
  },
  Bruchpilot: (c) => {
    flaeche(c, [0, 0.85, -0.75, -0.4, -0.35, -0.55], D);
    flaeche(c, [0, 0.85, 0.75, -0.4, 0.35, -0.55], D);
    viele(c, 0.28, reihe(2, -0.5, 1.1));
  },
  Doppelbruch: (c) => {
    flaeche(c, [0, 0.9, -0.85, -0.4, 0.85, -0.4], G);
    viele(c, 0.21, reihe(4, -0.45, 0.5));
  },
  Scherbenhaufen: (c) => {
    flaeche(c, [0, 0.95, -0.95, -0.5, 0.95, -0.5], G);
    viele(c, 0.12, reihe(9, -0.55, 0.23));
  },
  Kettenreaktion: (c) => {
    linie(c, [-0.5, -0.05, 0, 0.85, 0.5, -0.05], 0.15);
    linie(c, [-0.9, -0.75, -0.5, -0.05, -0.2, -0.75], 0.15);
    linie(c, [0.9, -0.75, 0.5, -0.05, 0.2, -0.75], 0.15);
  },
  Stachelbeere: (c) => stachelkugel(c, 0, 0, 0.68),
  Kakteenhagel: (c) => DREI.forEach(([x, y]) => stachelkugel(c, x, y, 0.36)),
  Kullerkeks: (c) => viertel(c, 0.52),
  Dampfwalze: (c) => viertel(c, 0.9),
  Schneeball: (c) => {
    viertel(c, 0.9, 0.5);
    flaeche(c, [0.4, 0.4, -0.35, 0.15, 0.15, -0.35], S);
  },
  Rückwärtsrolle: (c) => {
    viertel(c, 0.55);
    pfeilLinks(c, 0.65);
  },
  'Schwere Rückwärtsrolle': (c) => {
    viertel(c, 0.9);
    pfeilLinks(c, 1);
  },
  'Rückwärts-Schneeball': (c) => {
    viertel(c, 0.9, 0.5);
    flaeche(c, [-0.4, 0.4, 0.35, 0.15, -0.15, -0.35], S);
  },
  Bananenschale: (c) => banane(c),
  Bananensplit: (c) => {
    viele(c, 0.33, reihe(3, -0.15, 0.48), G);
    kreis(c, 0, -0.35, 0.33);
    pfad(c, 'M-.95-.1C-.6.95.6.95.95-.1C.5.35-.5.35-.95-.1Z');
  },
  Bananenstaude: (c) => {
    banane(c, -0.2, 0.2, 0.8);
    banane(c, 0.02, 0, 0.8);
    banane(c, 0.25, -0.2, 0.8);
  },
  Glühwürmchen: (c) => funkeln(c, 0, 0, 0.85),
  Wunderkerze: (c) => {
    funkeln(c, 0, 0, 0.8);
    FUENF.slice(1).forEach(([x, y]) => funkeln(c, x * 1.15, y * 1.15, 0.28));
  },
  Knisterknall: (c) => {
    funkeln(c, 0, 0, 1);
    rund(12, 0.8).forEach(([x, y], i) => i % 3 && funkeln(c, x, y, 0.24));
  },
  Hüpfburg: (c) => {
    ring(c, 0, 0, 0.66, 0.32, G);
    kreis(c, 0, 0, 0.5);
  },
  Doppelhüpfburg: (c) => {
    for (const d of [-0.4, 0.4]) {
      kreis(c, d, -d, 0.52, D);
      kreis(c, d, -d, 0.34);
    }
  },
  'Hüpfburg-Festival': (c) => {
    for (const d of [-0.62, 0, 0.62]) {
      kreis(c, d, -d, 0.36, G);
      kreis(c, d, -d, 0.23);
    }
  },
  Maulwurf: (c) => schaufel(c, 0, 0, 0.85),
  Großmaulwurf: (c) => {
    schaufel(c, 0, 0, 1);
    flaeche(c, [-0.62, 0, 0.62, 0, 0.62, 0.45, 0, 0.98, -0.62, 0.45]);
  },
  Baggersee: (c) => {
    flaeche(c, [-1, 0.1, -0.6, 0.1, -0.35, 0.7, 0.35, 0.7, 0.6, 0.1, 1, 0.1, 1, 1, -1, 1], D);
    schaufel(c, 0, 0, 0.62);
  },
  Erdloch: (c) => {
    block(c, -0.5);
    viele(c, 0.27, reihe(3, 0.6, 0.62));
  },
  Bodenfalle: (c) => haufen(c, 13, 0.92, 0.42, 0.25),
  Kraterfeld: (c) => haufen(c, 20, 0.78, 0.78, 0.25),
  Wühlmaus: (c) => {
    block(c, 0.2);
    linie(c, [-0.75, -0.8, 0.3, 0.6], 0.2);
  },
  Torpedoschwarm: (c) => {
    torpedo(c, -0.42, -0.3, 0.75);
    torpedo(c, 0.42, 0.42, 0.75);
    torpedo(c, 0, 0, 1.15);
  },
  Untergrundbewegung: (c) => {
    block(c, -0.6);
    flaeche(c, [0, -0.35, 0.55, 0.75, -0.55, 0.75], S);
  },
  Riesenwühler: (c) => {
    block(c, 0.2);
    linie(c, [-0.75, -0.85, 0.1, 0.1], 0.36);
    flaeche(c, [0.6, 0.65, -0.3, 0.4, 0.38, -0.25]);
  },
  Luftpost: (c) => {
    pfad(c, 'M-.95-.1L-.95-.6L-.7-.6L-.45-.15L.55-.15Q.95-.05.98.1Q.7.25.4.25L-.75.2Z');
    flaeche(c, [-0.2, 0.1, 0.3, 0.1, -0.35, 0.65, -0.6, 0.65], G);
  },
  Hubschrauberpost: (c) => {
    pfad(c, 'M-.95-.3L-.75-.3L-.6-.05L.1-.2Q.85-.25.9.2Q.6.5.1.45L-.15.15L-.95.05Z');
    linie(c, [-0.6, -0.55, 0.95, -0.55], 0.12, G);
    linie(c, [0.2, -0.55, 0.2, -0.2], 0.12, G);
    linie(c, [-0.15, 0.7, 0.75, 0.7], 0.12, G);
  },
  Bombenpost: (c) => {
    flaeche(c, [-1, -0.05, 1, -0.05, 1, 0.12, -1, 0.12], G);
    flaeche(c, [-0.07, -0.75, 0.07, -0.75, 0.07, 0, -0.07, 0], G);
    kreis(c, 0, 0.05, 0.38);
    viele(c, 0.17, reihe(2, 0.2, 1.25));
  },
  Donnergrollen: (c) => {
    linie(c, [-0.3, 0.25, 0.9, -0.8], 0.22);
    kreis(c, -0.4, 0.45, 0.4, G);
    kreis(c, -0.4, 0.45, 0.17);
    linie(c, [-0.95, 0.88, 0.4, 0.88], 0.15);
  },
  Amboss: (c) => {
    strich(c, 'M-.85.75Q-.6-.95.5-.75', 0.16);
    linie(c, [0.5, -0.75, 0.5, 0.45], 0.16);
    flaeche(c, [0.5, 0.9, 0.2, 0.35, 0.8, 0.35]);
  },
  Bodenstoß: (c) => {
    block(c, -0.6);
    strich(c, 'M-.85-.8Q-.6.9.5.75', 0.16);
    linie(c, [0.5, 0.75, 0.5, -0.25], 0.16);
    flaeche(c, [0.5, -0.7, 0.2, -0.15, 0.8, -0.15]);
  },
  Funke: (c) => strich(c, 'M0-.7C.1-.25.5-.05.45.35C.4.8-.4.8-.45.35C-.45.05-.1-.2 0-.7Z', 0.15),
  Lagerfeuer: (c) =>
    pfad(
      c,
      'M-.1-.95C.05-.5.45-.35.4 0L.6-.3C.95.4.6.9 0 .9S-.95.4-.55-.35L-.35 0C-.4-.4-.05-.55-.1-.95Z',
    ),
  Fegefeuer: (c) => {
    flaeche(
      c,
      [
        -0.95, 0.2, -0.65, -0.65, -0.45, -0.2, -0.1, -1, 0.2, -0.3, 0.55, -0.8, 0.95, 0.2, 0.6,
        0.95, -0.6, 0.95,
      ],
    );
    pfad(c, 'M0-.1C.45.35.4.85 0 .85S-.45.35 0-.1Z', G);
  },
  Horizont: (c) => {
    linie(c, [-0.95, -0.2, 0.95, -0.2], 0.14);
    for (const [r, f] of [
      [0.85, D],
      [0.58, G],
      [0.3, W],
    ] as const) {
      c.fillStyle = f;
      c.beginPath();
      c.arc(0, -0.1, r, 0, Math.PI);
      c.fill();
    }
  },
  Kehrbesen: (c) => {
    block(c, 0.35);
    linie(c, [-0.85, -0.05, 0.85, -0.05], 0.3, G);
    linie(c, [-0.9, -0.05, -0.55, -0.05], 0.3);
    linie(c, [0.55, -0.05, 0.9, -0.05], 0.3);
  },
  Gänseblümchen: (c) => rund(8, 0.65).forEach(([x, y], i) => kreis(c, x, y, 0.24, i % 2 ? G : W)),
  Blumenstrauß: (c) => {
    rund(8, 0.74).forEach(([x, y], i) => kreis(c, x, y, 0.25, i % 2 ? G : W));
    rund(8, 0.36).forEach(([x, y], i) => kreis(c, x, y, 0.13, i % 2 ? W : G));
  },
  Rüttelplatte: (c) => messlinie(c, 0.5),
  'Großes Rütteln': (c) => messlinie(c, 0.95),
  Blindschleiche: (c) => {
    strich(c, 'M-.6.75Q-.65-.35.2-.3', 0.32);
    c.fillStyle = W;
    c.beginPath();
    c.ellipse(0.38, -0.28, 0.42, 0.3, 0, 0, Math.PI * 2);
    c.fill();
    kreis(c, 0.45, -0.36, 0.08, S);
  },
  Würgeschlange: (c) => schlange(c, 0.24),
  Königskobra: (c) => {
    c.fillStyle = G;
    c.beginPath();
    c.ellipse(0.05, -0.5, 0.55, 0.42, 0, 0, Math.PI * 2);
    c.fill();
    schlange(c, 0.34);
  },
  Reißverschluss: schieber,
  Doppelzipp: (c) => {
    schieber(c);
    linie(c, [-0.2, 0.15, 0.2, 0.65], 0.12);
    linie(c, [0.2, 0.15, -0.2, 0.65], 0.12);
  },
  'Zipperlein-Quartett': (c) => {
    schieber(c);
    for (const [x, y] of FUENF.slice(1)) {
      const [sx, sy] = [Math.sign(x), Math.sign(y)];
      linie(c, [sx * 0.04, 0.4 + sy * 0.06, sx * 0.2, 0.4 + sy * 0.3], 0.08);
      flaeche(c, [
        sx * 0.29,
        0.4 + sy * 0.4,
        sx * 0.08,
        0.4 + sy * 0.34,
        sx * 0.27,
        0.4 + sy * 0.14,
      ]);
    }
  },
};

const HINTERGRUND = 1.25;

/** Malt das Symbol der Waffe um (x, y) mit Radius r; false, wenn sie keins hat. */
export function zeichneWaffenIcon(
  c: C,
  name: string,
  farbe: string,
  x: number,
  y: number,
  r: number,
): boolean {
  const icon = WAFFEN_ICONS[name];
  if (!icon) return false;
  c.save();
  const alpha = c.globalAlpha;
  const g = r * HINTERGRUND;
  c.fillStyle = farbe;
  c.globalAlpha = alpha * 0.26;
  c.fillRect(x - g, y - g, g * 2, g * 2);
  c.globalAlpha = alpha;
  c.translate(x, y);
  c.scale(r, r);
  c.lineCap = 'round';
  c.lineJoin = 'round';
  icon(c);
  c.restore();
  return true;
}

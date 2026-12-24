import { describe, expect, it, vi } from 'vitest';
import { loopbackFabrik } from '../src/net/fabrik';
import { bereinigeCode, zufallsCode, CODE_LAENGE } from '../src/net/code';
import { LobbyGast, LobbyHost } from '../src/net/lobby';
import { loopbackGast, loopbackHost } from '../src/net/loopbackHandschlag';
import { LoopbackHub } from '../src/net/transport';
import { knopfTreffer, type Knopf } from '../src/render/menu';
import type { Feld } from '../src/render/panel';
import { onlineLayout } from '../src/render/onlineMenue';
import { lobbyLayout } from '../src/render/lobby';
import { LobbyScreen } from '../src/ui/lobbyScreen';
import { OnlineMenue } from '../src/ui/onlineMenue';
import { matchAus, standardEinstellungen } from '../src/ui/einstellungen';
import { MENSCH, Spieler, nameVon, seiteVon } from '../src/ui/spieler';

function ueberlappen(a: Feld, b: Feld): boolean {
  return a.x < b.x + b.b && b.x < a.x + a.b && a.y < b.y + b.h && b.y < a.y + a.h;
}

function pruefe(knoepfe: Knopf[]): void {
  for (const k of knoepfe) {
    expect(k.feld.x, k.id).toBeGreaterThanOrEqual(0);
    expect(k.feld.x + k.feld.b, k.id).toBeLessThanOrEqual(1600);
    expect(k.feld.y + k.feld.h, k.id).toBeLessThanOrEqual(900);
    expect(knopfTreffer(knoepfe, k.feld.x + k.feld.b / 2, k.feld.y + k.feld.h / 2)?.id).toBe(k.id);
  }
  expect(new Set(knoepfe.map((k) => k.id)).size).toBe(knoepfe.length);
  for (let i = 0; i < knoepfe.length; i++) {
    for (let j = i + 1; j < knoepfe.length; j++) {
      expect(
        ueberlappen(knoepfe[i]!.feld, knoepfe[j]!.feld),
        `${knoepfe[i]!.id}/${knoepfe[j]!.id}`,
      ).toBe(false);
    }
  }
}

function lobbyMitGast(bots = 3) {
  const hub = new LoopbackHub();
  const e = standardEinstellungen();
  e.bots = Array.from({ length: bots }, (_, i) => ({ team: i % 2, stufe: 'mittel' as const }));
  const host = new LobbyHost(loopbackHost(hub.teilnehmer('h'), 'H'), 'ABCDE', e);
  const gast = new LobbyGast(loopbackGast(hub.teilnehmer('g'), 'ANNA'));
  for (let i = 0; i < 6; i++) hub.takt();
  return { hub, host, gast };
}

describe('Match-Code', () => {
  it('Zufallscode hat 5 erlaubte Zeichen; Eingaben werden bereinigt', () => {
    for (let i = 0; i < 50; i++) expect(zufallsCode()).toMatch(/^[A-HJ-NP-Z2-9]{5}$/);
    expect(bereinigeCode('ab0o1i-c d2e3f')).toBe('ABCD2');
    expect(CODE_LAENGE).toBe(5);
  });
});

describe('Online-Menü', () => {
  it('Knöpfe liegen im Bild und überlappen nicht', () => {
    pruefe(onlineLayout('wahl').knoepfe);
    const code = onlineLayout('code').knoepfe;
    pruefe(code);
    expect(code.filter((k) => k.id.startsWith('z:'))).toHaveLength(32);
  });

  it('Ablauf: Eröffnen, Beitreten mit Tasten, Löschen, Einfügen, Zurück', () => {
    const m = new OnlineMenue();
    expect(m.klick('eroeffnen')).toBe('hosten');
    expect(m.klick('beitreten')).toBeNull();
    expect(m.stufe).toBe('code');
    m.taste('a');
    m.taste('0'); // 0 gibt es nicht
    m.taste('b');
    m.klick('z:7');
    expect(m.code).toBe('AB7');
    m.taste('Backspace');
    m.klick('loeschen');
    expect(m.code).toBe('A');
    expect(m.klick('los')).toBeNull();
    expect(m.meldung).toBeTruthy();
    m.einfuegen('xy zq9-1');
    expect(m.code).toBe('AXYZQ');
    expect(m.taste('Enter')).toBe('beitreten');
    m.verbinde(true);
    expect(m.klick('eroeffnen')).toBeNull();
    m.verbinde(false, 'Fehler');
    expect(m.fehler).toBe(true);
    expect(m.taste('Escape')).toBeNull();
    expect(m.stufe).toBe('wahl');
    expect(m.taste('Escape')).toBe('zurueck');
  });

  it('Namensfeld: Tippen, Bildschirm-Tastatur, bis 12 Zeichen, wird gemerkt', () => {
    const speicher = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => speicher.get(k) ?? null,
      setItem: (k: string, v: string) => void speicher.set(k, v),
    });
    try {
      pruefe(onlineLayout('name').knoepfe);
      expect(onlineLayout('name').knoepfe.filter((k) => k.id.startsWith('z:'))).toHaveLength(37);
      const m = new OnlineMenue();
      expect(m.name).toBe('SPIELER');
      for (let i = 0; i < 7; i++) m.taste('Backspace');
      for (const z of 'anna lee') m.taste(z);
      expect(m.name).toBe('ANNA LEE');
      expect(m.klick('name')).toBeNull();
      expect(m.stufe).toBe('name');
      m.klick('z:7');
      m.klick('z: ');
      for (let i = 0; i < 9; i++) m.klick('z:X');
      expect(m.name).toBe('ANNA LEE7 XX');
      expect(m.name).toHaveLength(12);
      m.taste('Backspace');
      m.klick('loeschen');
      expect(m.klick('los')).toBeNull();
      expect(m.stufe).toBe('wahl');
      expect(m.meinName()).toBe('ANNA LEE7');
      expect(new OnlineMenue().name).toBe('ANNA LEE7');
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('die Loopback-Fabrik: Host öffnet, Gast tritt mit dem Code bei, falscher Code scheitert', async () => {
    const f = loopbackFabrik();
    const { code, transport } = await f.hosten('X');
    const beitritt = f.beitreten(code, 'Y');
    f.takt?.(); // die Zeit weiterdrehen, bis der Host antwortet
    f.takt?.();
    f.takt?.();
    const g = await beitritt;
    expect(g.host).toBe(transport.ich);
    await expect(f.beitreten('ZZZZZ', 'Y')).rejects.toThrow('nichtGefunden');
  });
});

describe('Lobby-Layout und -Bildschirm', () => {
  it('Host und Gast: Knöpfe im Bild und ohne Überlappung; der Gast hat keine Einstellungs-Pfeile', () => {
    const { host, gast } = lobbyMitGast();
    const h = lobbyLayout(host.zustand, 'h', true);
    const g = lobbyLayout(gast.zustand!, 'g', false);
    pruefe(h.knoepfe);
    pruefe(g.knoepfe);
    expect(h.knoepfe.some((k) => k.id === 'wind:+')).toBe(true);
    expect(g.knoepfe.some((k) => k.id === 'wind:+')).toBe(false);
    expect(h.knoepfe.some((k) => k.id === 'starten')).toBe(true);
    expect(g.knoepfe.some((k) => k.id === 'bereit')).toBe(true);
    // der Gast ändert nur sein eigenes Team
    expect(g.knoepfe.filter((k) => k.id.startsWith('team:')).map((k) => k.id)).toEqual([
      'team:1:-',
      'team:1:+',
    ]);
    expect(g.knoepfe.some((k) => k.id.startsWith('stufe:') || k.id.startsWith('weg:'))).toBe(false);
    expect(h.hauptAktiv).toBe(false);
    expect(h.teilnehmer.map((t) => t.farbe).length).toBe(4);
  });

  it('volle Lobby mit 8 Plätzen passt ins Bild', () => {
    const { host } = lobbyMitGast(7);
    expect(host.zustand.plaetze).toHaveLength(8);
    pruefe(lobbyLayout(host.zustand, 'h', true).knoepfe);
  });

  it('Host klickt: Einstellung ändern, Bot dazu, Starten erst wenn der Gast bereit ist', () => {
    const { hub, host, gast } = lobbyMitGast();
    const host2 = new LobbyScreen(host);
    const gast2 = new LobbyScreen(gast);
    const wind = host.zustand.einstellungen.windMax;
    host2.klick('wind:-');
    expect(host.zustand.einstellungen.windMax).toBe(wind - 1);
    // Training und „Alle Waffen“ werden übersprungen
    for (let i = 0; i < 5; i++) host2.klick('spielart:+');
    expect(host.zustand.einstellungen.spielart).not.toBe('training');
    host2.klick('waffen:-');
    host2.klick('waffen:-');
    expect(host.zustand.einstellungen.waffen).not.toBe('alle');
    host2.klick('bot+');
    expect(host.zustand.plaetze).toHaveLength(5);
    host2.klick('starten');
    expect(host.gestartet).toBe(false);
    // der Gast ändert nichts an den Einstellungen, aber sein Team
    gast2.klick('wind:-');
    gast2.klick('team:1:+');
    gast2.klick('bereit');
    for (let i = 0; i < 6; i++) hub.takt();
    expect(host.zustand.plaetze[1]!.team).toBe(1);
    expect(host.zustand.bereit).toEqual(['g']);
    let gestartet = 0;
    gast.beiStart(() => gestartet++);
    host2.klick('starten');
    for (let i = 0; i < 4; i++) hub.takt();
    expect(host.gestartet).toBe(true);
    expect(gestartet).toBe(1);
  });
});

describe('Mehrere Menschen: lokaler Panzer, Steuerer fern', () => {
  const match = () => matchAus(standardEinstellungen(), 5);

  it('offline bleibt alles wie bisher: Panzer 0 ist der Mensch', () => {
    const m = match();
    const s = new Spieler(m, () => 'mittel');
    expect(s.lokal).toBe(MENSCH);
    expect(s.istMensch(0)).toBe(true);
    expect(s.istMensch(1)).toBe(false);
    expect(s.istBot(1)).toBe(true);
    const t = m.world.tanks;
    expect(seiteVon(t[0]!)).toBe('self');
    expect(nameVon(t[0]!, t.length)).toBe('DU');
    expect(nameVon(t[1]!, t.length)).toBe('BOT 1');
  });

  it('lokal = 2: eigener Panzer blau, Team hellblau, Gegner rot; fremde Menschen mit Namen', () => {
    const m = match();
    const s = new Spieler(m, () => 'leicht', 2);
    s.zuweisen(0, { art: 'fern' });
    s.namen.set(0, 'ANNA');
    const t = m.world.tanks;
    expect(s.seite(t[2]!)).toBe('self');
    expect(s.seite(t[0]!)).toBe(t[0]!.team === t[2]!.team ? 'team' : 'enemy');
    expect(s.seite(t[1]!)).toBe(t[1]!.team === t[2]!.team ? 'team' : 'enemy');
    expect(s.name(t[2]!, t.length)).toBe('DU');
    expect(s.name(t[0]!, t.length)).toBe('ANNA');
    expect(s.name(t[3]!, t.length)).toBe('BOT 3');
    expect(s.istMensch(2)).toBe(true);
    expect(s.istMensch(0)).toBe(false);
    expect(s.istBot(0)).toBe(false);
  });

  it('Eingaben: nur der lokale Mensch und die Bots, der ferne Mensch nichts', () => {
    const m = match();
    // der Panzer, der gerade planen darf, ist lokal; ein anderer ist der ferne Mensch
    for (let i = 0; i < 400 && m.active.length === 0; i++) m.step([]);
    const lokal = m.active[0]!;
    const fern = m.world.tanks.find((t) => t.id !== lokal)!.id;
    const s = new Spieler(m, () => 'mittel', lokal);
    s.zuweisen(fern, { art: 'fern' });
    expect(m.isActive(lokal)).toBe(true);
    s.feuern = true;
    const eingaben = s.eingaben(m);
    expect(eingaben.find((e) => e.tankId === lokal)?.confirm).toBe(true);
    expect(eingaben.some((e) => e.tankId === fern)).toBe(false);
  });
});

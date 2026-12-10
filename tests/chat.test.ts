import { describe, expect, it } from 'vitest';
import { CHAT_SAETZE } from '../src/i18n/online';
import { transportChat } from '../src/net/chat';
import { LoopbackHub } from '../src/net/transport';
import { knopfTreffer } from '../src/render/menu';
import { chatKnoepfe } from '../src/render/chat';
import { BLASE_MS, ChatZustand } from '../src/ui/chatZustand';

describe('Schnell-Chat', () => {
  it('hat die 8 Sätze aus dem Bauplan', () => {
    expect(CHAT_SAETZE).toHaveLength(8);
    expect(CHAT_SAETZE[0]).toBe('Viel Glück!');
    expect(CHAT_SAETZE[7]).toBe('Gutes Spiel!');
  });

  it('der Satz geht über das Netz, beim Absender erscheint die Blase sofort', () => {
    const hub = new LoopbackHub();
    const a = hub.teilnehmer('a');
    const b = hub.teilnehmer('b');
    let jetzt = 1000;
    const chatA = new ChatZustand(transportChat(a, 0), 0, () => jetzt);
    const chatB = new ChatZustand(transportChat(b, 1), 1, () => jetzt);
    chatA.oeffnen();
    expect(chatA.taste('3')).toBe(true);
    expect(chatA.offen).toBe(false);
    expect(chatA.sichtbar()).toEqual([{ tankId: 0, text: 'Glück gehabt!', alpha: 1 }]);
    expect(chatB.sichtbar()).toEqual([]);
    hub.takt();
    hub.takt();
    expect(chatB.sichtbar()).toEqual([{ tankId: 0, text: 'Glück gehabt!', alpha: 1 }]);
    jetzt += BLASE_MS - 100;
    expect(chatB.sichtbar()[0]!.alpha).toBeLessThan(1);
    jetzt += 200;
    expect(chatB.sichtbar()).toEqual([]);
  });

  it('Tasten zählen nur bei offener Liste; ungültige Sätze gehen nicht raus', () => {
    const hub = new LoopbackHub();
    const a = hub.teilnehmer('a');
    const b = hub.teilnehmer('b');
    const erhalten: number[] = [];
    b.beiNachricht((_v, n) => n.art === 'chat' && erhalten.push(n.satz));
    const kanal = transportChat(a, 0);
    const chat = new ChatZustand(kanal, 0, () => 0);
    expect(chat.taste('1')).toBe(false);
    chat.oeffnen();
    expect(chat.taste('9')).toBe(false);
    expect(chat.taste('Escape')).toBe(true);
    kanal.sende(8);
    kanal.sende(-1);
    kanal.sende(7);
    hub.takt();
    hub.takt();
    expect(erhalten).toEqual([7]);
  });

  it('Knöpfe: Chat-Knopf immer, die acht Sätze nur bei offener Liste, ohne Überlappung', () => {
    expect(chatKnoepfe(false).map((k) => k.id)).toEqual(['chat']);
    const offen = chatKnoepfe(true);
    expect(offen).toHaveLength(9);
    for (const k of offen) {
      expect(k.feld.x).toBeGreaterThanOrEqual(0);
      expect(k.feld.x + k.feld.b).toBeLessThanOrEqual(1600);
      expect(k.feld.y + k.feld.h).toBeLessThanOrEqual(900);
      expect(knopfTreffer(offen, k.feld.x + k.feld.b / 2, k.feld.y + k.feld.h / 2)?.id).toBe(k.id);
    }
  });
});

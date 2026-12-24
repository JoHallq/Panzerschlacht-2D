import { describe, expect, it } from 'vitest';
import { CHAT_MAX, chatText, transportChat } from '../src/net/chat';
import { LoopbackHub } from '../src/net/transport';
import { chatKnoepfe } from '../src/render/chat';
import { setzeTouch } from '../src/render/touchModus';
import { BLASE_JE_ZEICHEN_MS, BLASE_MS, ChatZustand, VERLAUF_MAX } from '../src/ui/chatZustand';
import { aenderung } from '../src/ui/tastatur';

const PANZER: Record<string, number> = { a: 0, b: 1 };
const panzerVon = (peer: string): number | undefined => PANZER[peer];

function tippe(chat: ChatZustand, text: string): void {
  for (const z of text) chat.taste(z);
}

describe('Chat', () => {
  it('getippter Text geht über das Netz, beim Absender erscheint die Blase sofort', () => {
    const hub = new LoopbackHub();
    const a = hub.teilnehmer('a');
    const b = hub.teilnehmer('b');
    let jetzt = 1000;
    const chatA = new ChatZustand(transportChat(a, panzerVon), 0, () => jetzt);
    const chatB = new ChatZustand(transportChat(b, panzerVon), 1, () => jetzt);
    const text = 'Du triffst ja nicht mal den Boden!';
    chatA.oeffnen();
    tippe(chatA, `${text}?`);
    chatA.taste('Backspace');
    expect(chatA.entwurf).toBe(text);
    chatA.taste('Enter');
    expect([chatA.offen, chatA.entwurf]).toEqual([false, '']);
    expect(chatA.sichtbar()).toEqual([{ tankId: 0, text, alpha: 1 }]);
    expect(chatB.sichtbar()).toEqual([]);
    hub.takt();
    hub.takt();
    expect(chatB.sichtbar()).toEqual([{ tankId: 0, text, alpha: 1 }]);
    jetzt += BLASE_MS + text.length * BLASE_JE_ZEICHEN_MS - 100;
    expect(chatB.sichtbar()[0]!.alpha).toBeLessThan(1);
    jetzt += 200;
    expect(chatB.sichtbar()).toEqual([]);
    // der Verlauf bleibt
    expect(chatB.verlauf()).toEqual([{ tankId: 0, text }]);
  });

  it('zu: keine Taste zählt; offen: alle, auch Pfeile; Esc behält den Entwurf, Leeres geht nicht raus', () => {
    const gesendet: string[] = [];
    const chat = new ChatZustand(
      { sende: (t) => gesendet.push(t), beiChat: () => () => undefined },
      0,
      () => 0,
    );
    expect(chat.taste('a')).toBe(false);
    chat.oeffnen();
    expect(chat.taste('ArrowLeft')).toBe(true);
    tippe(chat, '  Na, ');
    expect(chat.entwurf).toBe('Na, ');
    chat.taste('Escape');
    expect(chat.offen).toBe(false);
    chat.oeffnen();
    chat.einfuegen('zu weit?');
    chat.taste('Enter');
    chat.oeffnen();
    tippe(chat, '   ');
    chat.taste('Enter');
    expect(gesendet).toEqual(['Na, zu weit?']);
    expect(chat.offen).toBe(false);
  });

  it('säubert Text: Länge, Zeilenumbrüche, unsichtbare Zeichen, falsche Typen', () => {
    expect(chatText('a\n\tb\u202ec\u0007 ')).toBe('a bc');
    expect(Array.from(chatText('😀'.repeat(200)))).toHaveLength(CHAT_MAX);
    expect(chatText('x'.repeat(5000))).toHaveLength(CHAT_MAX);
    expect([chatText(3), chatText(null), chatText(undefined), chatText('  ')]).toEqual([
      '',
      '',
      '',
      '',
    ]);
  });

  it('der Absender kommt aus der Verbindung; Fremde und kaputte Nachrichten zählen nicht', () => {
    const hub = new LoopbackHub();
    const a = hub.teilnehmer('a');
    const b = hub.teilnehmer('b');
    const fremd = hub.teilnehmer('fremd');
    const erhalten: [number, string][] = [];
    transportChat(a, panzerVon).beiChat((id, text) => erhalten.push([id, text]));
    b.sende('a', { art: 'chat', text: 'eins', tankId: 0 } as never);
    b.sende('a', { art: 'chat', text: 7 } as never);
    fremd.sende('a', { art: 'chat', text: 'zwei' });
    hub.takt();
    hub.takt();
    expect(erhalten).toEqual([[1, 'eins']]);
  });

  it('der Verlauf behält nur die neuesten Nachrichten', () => {
    const chat = new ChatZustand({ sende: () => undefined, beiChat: () => () => undefined }, 0);
    for (let i = 0; i < VERLAUF_MAX + 3; i++) {
      chat.oeffnen();
      tippe(chat, `n${i}`);
      chat.taste('Enter');
    }
    expect(chat.verlauf()).toHaveLength(VERLAUF_MAX);
    expect(chat.verlauf().at(-1)!.text).toBe(`n${VERLAUF_MAX + 2}`);
  });

  it('der Knopf erscheint nur am Touch-Gerät', () => {
    expect(chatKnoepfe()).toEqual([]);
    setzeTouch(true);
    expect(chatKnoepfe().map((k) => k.id)).toEqual(['chat']);
    setzeTouch(false);
  });

  it('Bildschirmtastatur: ein Emoji löschen ist eine Rücktaste', () => {
    expect(aenderung('a😀', 'a')).toEqual({ zurueck: 1, text: '' });
    expect(aenderung('a😀', 'a😁')).toEqual({ zurueck: 1, text: '😁' });
  });
});

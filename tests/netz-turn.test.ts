import { describe, expect, it } from 'vitest';
import { turnUrls } from '../src/net/turn';

describe('TURN-Adressen', () => {
  it('ergänzt turn: und die TCP-Variante', () => {
    expect(turnUrls('relay1.expressturn.com:3478')).toEqual([
      'turn:relay1.expressturn.com:3478',
      'turn:relay1.expressturn.com:3478?transport=tcp',
    ]);
  });
  it('lässt fertige Adressen und Transport-Angaben stehen, mehrere mit Komma', () => {
    expect(turnUrls(' turn:a.de:3478?transport=udp , turns:b.de:443 ,')).toEqual([
      'turn:a.de:3478?transport=udp',
      'turns:b.de:443',
      'turns:b.de:443?transport=tcp',
    ]);
  });
  it('leer = nichts', () => {
    expect(turnUrls('')).toEqual([]);
  });
});

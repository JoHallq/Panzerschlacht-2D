import { describe, expect, it } from 'vitest';
import { SPIELVERSION } from '../src/sim/version';

describe('Spielversion', () => {
  it('hat das Format Major.Minor.Patch', () => {
    expect(SPIELVERSION).toMatch(/^\d+\.\d+\.\d+$/);
  });
});

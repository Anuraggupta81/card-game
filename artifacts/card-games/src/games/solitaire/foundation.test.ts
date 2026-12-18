import { describe, expect, it } from '@jest/globals';
import { canPlaceOnFoundation } from './rules';

describe('solitaire foundations', () => {
  it('starts each foundation with an ace', () => {
    expect(canPlaceOnFoundation({ suit: 'S', rank: 14 }, [])).toBe(true);
    expect(canPlaceOnFoundation({ suit: 'S', rank: 2 }, [])).toBe(false);
  });

  it('builds 2 onto ace in the same suit', () => {
    const aceOfSpades = [{ suit: 'S' as const, rank: 14 as const }];
    expect(canPlaceOnFoundation({ suit: 'S', rank: 2 }, aceOfSpades)).toBe(true);
    expect(canPlaceOnFoundation({ suit: 'H', rank: 2 }, aceOfSpades)).toBe(false);
    expect(canPlaceOnFoundation({ suit: 'S', rank: 3 }, aceOfSpades)).toBe(false);
  });

  it('builds up to king', () => {
    const pile = [{ suit: 'D' as const, rank: 12 as const }];
    expect(canPlaceOnFoundation({ suit: 'D', rank: 13 }, pile)).toBe(true);
    expect(canPlaceOnFoundation({ suit: 'D', rank: 11 }, pile)).toBe(false);
  });
});

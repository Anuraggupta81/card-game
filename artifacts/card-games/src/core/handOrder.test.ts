import { describe, expect, it } from '@jest/globals';
import { ACE_HIGH, sortHand, twentyNineRank } from './handOrder';

describe('hand order', () => {
  it('groups suits in Spades, Hearts, Diamonds, Clubs and ranks Ace high within a suit', () => {
    const hand = [
      { suit: 'C' as const, rank: 9 as const }, { suit: 'H' as const, rank: 8 as const },
      { suit: 'S' as const, rank: 14 as const }, { suit: 'H' as const, rank: 14 as const },
      { suit: 'S' as const, rank: 2 as const },
    ];
    expect(sortHand(hand, ACE_HIGH).map((c) => `${c.suit}${c.rank}`)).toEqual(['S14', 'S2', 'H14', 'H8', 'C9']);
  });

  it('orders 29 cards with the trump suit ranked J 9 A 10 K Q 8 7', () => {
    const hand = [
      { suit: 'H' as const, rank: 11 as const }, { suit: 'H' as const, rank: 9 as const },
      { suit: 'H' as const, rank: 14 as const }, { suit: 'H' as const, rank: 7 as const },
    ];
    expect(sortHand(hand, twentyNineRank('H')).map((c) => c.rank)).toEqual([11, 9, 14, 7]);
  });

  it('orders 29 non-trump cards as A 10 K Q J 9 8 7', () => {
    const hand = [
      { suit: 'S' as const, rank: 11 as const }, { suit: 'S' as const, rank: 14 as const },
      { suit: 'S' as const, rank: 9 as const }, { suit: 'S' as const, rank: 10 as const },
    ];
    expect(sortHand(hand, twentyNineRank('H')).map((c) => c.rank)).toEqual([14, 10, 11, 9]);
  });
});

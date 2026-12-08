import { describe, expect, it } from '@jest/globals';
import { legalPlays, trickWinnerIndex } from './trick';

describe('trick helpers', () => {
  it('requires following the led suit when possible', () => {
    const hand = [
      { suit: 'H' as const, rank: 4 as const },
      { suit: 'S' as const, rank: 14 as const },
      { suit: 'H' as const, rank: 9 as const },
    ];
    expect(legalPlays(hand, 'H')).toEqual([hand[0], hand[2]]);
    expect(legalPlays(hand, 'D')).toEqual(hand);
  });

  it('uses trump before a higher card in the led suit', () => {
    const plays = [
      { player: 0, card: { suit: 'H' as const, rank: 14 as const } },
      { player: 1, card: { suit: 'S' as const, rank: 7 as const } },
      { player: 2, card: { suit: 'H' as const, rank: 2 as const } },
    ];
    expect(trickWinnerIndex(plays, 'H', 'S')).toBe(1);
  });

  it('supports a game-specific trump order', () => {
    const plays = [
      { player: 0, card: { suit: 'S' as const, rank: 14 as const } },
      { player: 1, card: { suit: 'S' as const, rank: 2 as const } },
    ];
    expect(trickWinnerIndex(plays, 'H', 'S', (card) => (card.rank === 2 ? 20 : card.rank))).toBe(1);
  });

  it('uses an effective suit callback for following suit and winner comparison', () => {
    const trump = 'D' as const;
    const asGameSuit = (card: { suit: 'S' | 'H' | 'D' | 'C'; rank: number }) =>
      card.rank === 7 ? trump : card.suit;
    const hand = [
      { suit: 'H' as const, rank: 7 as const },
      { suit: 'D' as const, rank: 8 as const },
      { suit: 'H' as const, rank: 8 as const },
    ];
    expect(legalPlays(hand, 'D', asGameSuit)).toEqual([hand[0], hand[1]]);
    expect(legalPlays(hand, 'H', asGameSuit)).toEqual([hand[2]]);

    const plays = [
      { player: 0, card: { suit: 'D' as const, rank: 14 as const } },
      { player: 1, card: { suit: 'H' as const, rank: 7 as const } },
      { player: 2, card: { suit: 'S' as const, rank: 7 as const } },
    ];
    expect(trickWinnerIndex(plays, 'D', trump, (card) => card.rank === 7 ? (card.suit === 'H' ? 100 : 99) : card.rank, asGameSuit)).toBe(1);
  });
});

import { describe, expect, it } from '@jest/globals';
import { deck30, deck32, full52, seededShuffle, type Card, type Suit } from './cards';

const key = (card: Card) => `${card.suit}${card.rank}`;

describe('card deck builders', () => {
  it('builds one unique card for every suit and rank in a full deck', () => {
    const cards = full52();
    expect(cards).toHaveLength(52);
    expect(new Set(cards.map(key)).size).toBe(52);
    expect(cards).toContainEqual({ suit: 'S', rank: 14 });
    expect(cards).toContainEqual({ suit: 'C', rank: 2 });
  });

  it('builds the 32-card deck from sevens through aces', () => {
    const cards = deck32();
    expect(cards).toHaveLength(32);
    expect(cards.every((card) => card.rank >= 7)).toBe(true);
    expect(cards.filter((card) => card.suit === 'H')).toHaveLength(8);
  });

  it('builds the 30-card deck with only the heart and spade sevens', () => {
    const cards = deck30();
    const sevens = cards.filter((card) => card.rank === 7).map((card) => card.suit).sort();
    expect(cards).toHaveLength(30);
    expect(sevens).toEqual(['H', 'S']);
    expect(cards.every((card) => card.rank >= 8 || card.rank === 7)).toBe(true);
  });

  it('shuffles reproducibly for the same seed without losing cards', () => {
    const deck = full52();
    const first = seededShuffle(deck, 123456);
    expect(seededShuffle(deck, 123456)).toEqual(first);
    expect(seededShuffle(deck, 123457)).not.toEqual(first);
    expect(new Set(first.map(key)).size).toBe(52);
  });
});

import type { Card, Suit } from './cards';

/** Suits are grouped in this order, so all cards of one suit sit together. */
export const SUIT_ORDER: Suit[] = ['S', 'H', 'D', 'C'];

/** Plain ranking: Ace is highest, then King down to 2. */
export const ACE_HIGH = (card: Card): number => card.rank;

/**
 * 29 ranking, weakest to strongest. The trump suit runs 7 8 Q K 10 A 9 J;
 * other suits run 7 8 9 J Q K 10 A.
 */
const TWENTY_NINE_TRUMP = [7, 8, 12, 13, 10, 14, 9, 11];
const TWENTY_NINE_PLAIN = [7, 8, 9, 11, 12, 13, 10, 14];

export function twentyNineRank(trump: Suit | null): (card: Card) => number {
  return (card) => {
    const order = trump !== null && card.suit === trump ? TWENTY_NINE_TRUMP : TWENTY_NINE_PLAIN;
    return order.indexOf(card.rank);
  };
}

/**
 * Returns a copy of the hand with each suit grouped together, suits in SUIT_ORDER,
 * and cards within a suit from strongest to weakest by `strength`.
 */
export function sortHand(cards: readonly Card[], strength: (card: Card) => number = ACE_HIGH): Card[] {
  return [...cards].sort((a, b) =>
    SUIT_ORDER.indexOf(a.suit) - SUIT_ORDER.indexOf(b.suit) || strength(b) - strength(a),
  );
}

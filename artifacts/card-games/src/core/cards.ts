export type Suit = 'S' | 'H' | 'D' | 'C';
export type Rank = 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14;

export type Card = {
  suit: Suit;
  rank: Rank;
};

const SUITS: Suit[] = ['S', 'H', 'D', 'C'];
const RANKS: Rank[] = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14];

export function full52(): Card[] {
  return SUITS.flatMap((suit) => RANKS.map((rank) => ({ suit, rank })));
}

/** The 32-card deck used by 29: sevens through aces in every suit. */
export function deck32(): Card[] {
  return SUITS.flatMap((suit) =>
    RANKS.filter((rank) => rank >= 7).map((rank) => ({ suit, rank })),
  );
}

/** The 30-card deck used by 7-8 and 3-2-5. */
export function deck30(): Card[] {
  const cards = SUITS.flatMap((suit) =>
    RANKS.filter((rank) => rank >= 8).map((rank) => ({ suit, rank })),
  );
  cards.push({ suit: 'H', rank: 7 }, { suit: 'S', rank: 7 });
  return cards;
}

export function mulberry32(seed: number): () => number {
  let value = seed >>> 0;
  return () => {
    value += 0x6d2b79f5;
    let result = value;
    result = Math.imul(result ^ (result >>> 15), result | 1);
    result ^= result + Math.imul(result ^ (result >>> 7), result | 61);
    return ((result ^ (result >>> 14)) >>> 0) / 4294967296;
  };
}

export function seededShuffle<T>(items: readonly T[], seed: number): T[] {
  const result = [...items];
  const random = mulberry32(seed);
  for (let index = result.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(random() * (index + 1));
    [result[index], result[swapIndex]] = [result[swapIndex], result[index]];
  }
  return result;
}

export function rankLabel(rank: Rank): string {
  if (rank === 14) return 'A';
  if (rank === 13) return 'K';
  if (rank === 12) return 'Q';
  if (rank === 11) return 'J';
  return String(rank);
}

/** Full suit names, as shown on screen. */
export const SUIT_FULL_NAMES: Record<Suit, string> = {
  S: 'Spades',
  H: 'Hearts',
  D: 'Diamonds',
  C: 'Clubs',
};

/** Full name with its symbol, e.g. "Spades (♠)". */
export function suitLabel(suit: Suit): string {
  return `${SUIT_FULL_NAMES[suit]} (${suitSymbol(suit)})`;
}

export function suitSymbol(suit: Suit): string {
  const symbols: Record<Suit, string> = {
    S: '♠',
    H: '♥',
    D: '♦',
    C: '♣',
  };
  return symbols[suit];
}

export function isRed(suit: Suit): boolean {
  return suit === 'H' || suit === 'D';
}

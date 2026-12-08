import type { Card } from './cards';

export type TeenPattiCategory =
  | 'high-card'
  | 'pair'
  | 'color'
  | 'sequence'
  | 'pure-sequence'
  | 'trail';

export type TeenPattiHandValue = {
  category: TeenPattiCategory;
  strength: number;
  tieBreak: number[];
};

export type TeenPattiRules = {
  /** When true, A-2-3 is the lowest sequence; otherwise it ranks above K-Q-J. */
  a23Low: boolean;
};

const CATEGORY_STRENGTH: Record<TeenPattiCategory, number> = {
  'high-card': 1,
  pair: 2,
  color: 3,
  sequence: 4,
  'pure-sequence': 5,
  trail: 6,
};

const DESCENDING_RANKS = (cards: readonly Card[]) =>
  cards.map((card) => card.rank).sort((a, b) => b - a);

function sequenceStrength(ranks: readonly number[], a23Low: boolean): number | null {
  const unique = [...new Set(ranks)].sort((a, b) => a - b);
  if (unique.length !== 3) return null;

  const key = unique.join(',');
  if (key === '12,13,14') return 14;
  if (key === '2,3,14') return a23Low ? 1 : 13.5;
  if (unique[2]! - unique[0]! === 2) return unique[2]!;
  return null;
}

export function evaluateTeenPatti(
  cards: readonly Card[],
  rules: TeenPattiRules = { a23Low: true },
): TeenPattiHandValue {
  if (cards.length !== 3) {
    throw new Error(`Teen Patti hands contain exactly 3 cards; received ${cards.length}.`);
  }
  const ranks = cards.map((card) => card.rank);
  const sorted = DESCENDING_RANKS(cards);
  const sameSuit = cards.every((card) => card.suit === cards[0]!.suit);
  const sequence = sequenceStrength(ranks, rules.a23Low);
  const counts = new Map<number, number>();
  ranks.forEach((rank) => counts.set(rank, (counts.get(rank) ?? 0) + 1));
  const pairRank = [...counts.entries()].find(([, count]) => count === 2)?.[0];

  let category: TeenPattiCategory;
  let tieBreak: number[];
  if (counts.size === 1) {
    category = 'trail';
    tieBreak = [ranks[0]!];
  } else if (sameSuit && sequence !== null) {
    category = 'pure-sequence';
    tieBreak = [sequence];
  } else if (sequence !== null) {
    category = 'sequence';
    tieBreak = [sequence];
  } else if (sameSuit) {
    category = 'color';
    tieBreak = sorted;
  } else if (pairRank !== undefined) {
    category = 'pair';
    tieBreak = [pairRank, ...sorted.filter((rank) => rank !== pairRank)];
  } else {
    category = 'high-card';
    tieBreak = sorted;
  }

  return { category, strength: CATEGORY_STRENGTH[category], tieBreak };
}

/** Returns 1 when the first hand wins, -1 when the second wins, and 0 on a tie. */
export function compareTeenPattiHands(
  first: readonly Card[],
  second: readonly Card[],
  rules: TeenPattiRules = { a23Low: true },
): -1 | 0 | 1 {
  const left = evaluateTeenPatti(first, rules);
  const right = evaluateTeenPatti(second, rules);
  if (left.strength !== right.strength) {
    return left.strength > right.strength ? 1 : -1;
  }
  const length = Math.max(left.tieBreak.length, right.tieBreak.length);
  for (let index = 0; index < length; index += 1) {
    const leftValue = left.tieBreak[index] ?? 0;
    const rightValue = right.tieBreak[index] ?? 0;
    if (leftValue !== rightValue) return leftValue > rightValue ? 1 : -1;
  }
  return 0;
}

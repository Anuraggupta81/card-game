import {
  full52,
  seededShuffle,
  type Card,
  type Rank,
} from '../../core/cards';
import {
  compareTeenPattiHands,
  evaluateTeenPatti,
  type TeenPattiRules,
} from '../../core/teenpatti';

export type PattiCategory =
  | 'high-card'
  | 'pair'
  | 'two-pair'
  | 'three-kind'
  | 'straight'
  | 'flush'
  | 'four-kind'
  | 'straight-flush';

export const DEFAULT_CATEGORY_ORDER: PattiCategory[] = [
  'high-card',
  'pair',
  'two-pair',
  'three-kind',
  'straight',
  'flush',
  'four-kind',
  'straight-flush',
];

export type ArrangementSpec = {
  game: '13-patti' | '17-patti';
  playerCount: 4 | 3;
  handSizes: number[];
  cardCount: number;
  sweepBonus: number;
};

export const ARRANGEMENT_SPECS: Record<ArrangementSpec['game'], ArrangementSpec> = {
  '13-patti': {
    game: '13-patti',
    playerCount: 4,
    handSizes: [3, 3, 3, 3],
    cardCount: 13,
    sweepBonus: 3,
  },
  '17-patti': {
    game: '17-patti',
    playerCount: 3,
    // 17 cards: five 3-card hands are scored and the last 2 cards are discarded.
    handSizes: [3, 3, 3, 3, 3],
    cardCount: 17,
    sweepBonus: 3,
  },
};

export type HandArrangement = {
  hands: Card[][];
  /** Cards left out of scoring: the spare for 13 Patti, two for 17 Patti. */
  discards: Card[];
};

export type ArrangementState = {
  game: ArrangementSpec['game'];
  difficulty: 'easy' | 'medium' | 'hard';
  roundLimit: number;
  round: number;
  handsByPlayer: Card[][];
  layouts: HandArrangement[];
  scores: number[];
  roundScores: number[] | null;
  revealIndex: number;
  status: 'arranging' | 'revealing' | 'round-complete' | 'complete';
  seed: number;
  categoryOrder: PattiCategory[];
  sweepBonus: number;
  teenPattiRules: TeenPattiRules;
};

export type ArrangementAction =
  | { type: 'swap'; first: number; second: number }
  | { type: 'suggest' }
  | { type: 'submit' }
  | { type: 'timeout' }
  | { type: 'restore'; cards: Card[] }
  | { type: 'reveal-next' }
  | { type: 'next-round' };

export type FourCardValue = {
  category: PattiCategory;
  strength: number;
  tieBreak: number[];
};

const cardKey = (card: Card) => `${card.suit}${card.rank}`;
const rankCounts = (cards: readonly Card[]) => {
  const counts = new Map<Rank, number>();
  cards.forEach(({ rank }) => counts.set(rank, (counts.get(rank) ?? 0) + 1));
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || b[0] - a[0]);
};

function straightHigh(cards: readonly Card[]): number | null {
  const ranks = [...new Set(cards.map((card) => card.rank))].sort((a, b) => a - b);
  if (ranks.length !== cards.length) return null;
  if (ranks[ranks.length - 1]! - ranks[0]! === cards.length - 1) return ranks[ranks.length - 1]!;
  if (cards.length === 4 && ranks.join(',') === '2,3,4,14') return 4;
  return null;
}

export function evaluateFourCardHand(
  cards: readonly Card[],
  categoryOrder: readonly PattiCategory[] = DEFAULT_CATEGORY_ORDER,
): FourCardValue {
  if (cards.length !== 4) throw new Error(`Four-card hands contain exactly 4 cards; received ${cards.length}.`);
  const counts = rankCounts(cards);
  const ranks = cards.map((card) => card.rank).sort((a, b) => b - a);
  const flush = cards.every((card) => card.suit === cards[0]!.suit);
  const runHigh = straightHigh(cards);
  let category: PattiCategory;
  let tieBreak: number[];

  if (flush && runHigh !== null) {
    category = 'straight-flush';
    tieBreak = [runHigh];
  } else if (counts[0]?.[1] === 4) {
    category = 'four-kind';
    tieBreak = [counts[0][0]];
  } else if (counts[0]?.[1] === 3) {
    category = 'three-kind';
    tieBreak = [counts[0][0], counts[1]?.[0] ?? 0];
  } else if (counts[0]?.[1] === 2 && counts[1]?.[1] === 2) {
    category = 'two-pair';
    tieBreak = [Math.max(counts[0][0], counts[1][0]), Math.min(counts[0][0], counts[1][0])];
  } else if (runHigh !== null) {
    category = 'straight';
    tieBreak = [runHigh];
  } else if (flush) {
    category = 'flush';
    tieBreak = ranks;
  } else if (counts[0]?.[1] === 2) {
    category = 'pair';
    tieBreak = [counts[0][0], ...counts.slice(1).map(([rank]) => rank).sort((a, b) => b - a)];
  } else {
    category = 'high-card';
    tieBreak = ranks;
  }

  const ordered = [...categoryOrder];
  const strength = ordered.indexOf(category);
  if (strength < 0) throw new Error(`Category order is missing ${category}.`);
  return { category, strength: strength + 1, tieBreak };
}

export function compareFourCardHands(
  first: readonly Card[],
  second: readonly Card[],
  categoryOrder: readonly PattiCategory[] = DEFAULT_CATEGORY_ORDER,
): -1 | 0 | 1 {
  const left = evaluateFourCardHand(first, categoryOrder);
  const right = evaluateFourCardHand(second, categoryOrder);
  if (left.strength !== right.strength) return left.strength > right.strength ? 1 : -1;
  for (let index = 0; index < Math.max(left.tieBreak.length, right.tieBreak.length); index += 1) {
    const a = left.tieBreak[index] ?? 0;
    const b = right.tieBreak[index] ?? 0;
    if (a !== b) return a > b ? 1 : -1;
  }
  return 0;
}

export function compareArrangementHands(
  first: readonly Card[],
  second: readonly Card[],
  categoryOrder: readonly PattiCategory[] = DEFAULT_CATEGORY_ORDER,
  rules?: TeenPattiRules,
): -1 | 0 | 1 {
  if (first.length === 3 && second.length === 3) return compareTeenPattiHands(first, second, rules);
  if (first.length === 4 && second.length === 4) return compareFourCardHands(first, second, categoryOrder);
  throw new Error('Hands being compared must have the same supported size (3 or 4).');
}

export function validateArrangement(
  cards: readonly Card[],
  arrangement: HandArrangement,
  spec: ArrangementSpec,
): boolean {
  if (cards.length !== spec.cardCount || arrangement.hands.length !== spec.handSizes.length) return false;
  if (arrangement.hands.some((hand, index) => hand.length !== spec.handSizes[index])) return false;
  const arranged = [...arrangement.hands.flat(), ...arrangement.discards];
  if (arranged.length !== cards.length) return false;
  const inputKeys = cards.map(cardKey);
  const outputKeys = arranged.map(cardKey);
  if (new Set(inputKeys).size !== inputKeys.length || new Set(outputKeys).size !== outputKeys.length) return false;
  return inputKeys.every((key) => outputKeys.includes(key));
}

function groupValue(
  cards: readonly Card[],
  categoryOrder: readonly PattiCategory[],
  rules: TeenPattiRules,
): number {
  const value = cards.length === 3
    ? evaluateTeenPatti(cards, rules)
    : evaluateFourCardHand(cards, categoryOrder);
  return value.strength * 1_000_000 + value.tieBreak.reduce((score, rank, index) => score + rank * (100 ** (value.tieBreak.length - index - 1)), 0);
}

function combinations(mask: number, size: number, count: number): number[] {
  const indexes: number[] = [];
  for (let index = 0; index < count; index += 1) if (mask & (1 << index)) indexes.push(index);
  const result: number[] = [];
  const choose = (start: number, left: number, picked: number) => {
    if (left === 0) {
      result.push(picked);
      return;
    }
    for (let index = start; index <= indexes.length - left; index += 1) {
      choose(index + 1, left - 1, picked | (1 << indexes[index]!));
    }
  };
  choose(0, size, 0);
  return result;
}

export function arrangementScore(
  arrangement: HandArrangement,
  categoryOrder: readonly PattiCategory[] = DEFAULT_CATEGORY_ORDER,
  rules: TeenPattiRules = { a23Low: true },
): number {
  return arrangement.hands.reduce((score, hand) => score + groupValue(hand, categoryOrder, rules), 0);
}

/** Exact dynamic-programming search over card subsets; all returned layouts are valid and score-maximal. */
export function suggestArrangement(
  cards: readonly Card[],
  spec: ArrangementSpec,
  categoryOrder: readonly PattiCategory[] = DEFAULT_CATEGORY_ORDER,
  rules: TeenPattiRules = { a23Low: true },
): HandArrangement {
  if (cards.length !== spec.cardCount || new Set(cards.map(cardKey)).size !== cards.length) {
    throw new Error(`A ${spec.game} arrangement requires ${spec.cardCount} unique cards.`);
  }
  const fullMask = (1 << cards.length) - 1;
  const memo = new Map<string, { score: number; groups: number[] }>();
  const solve = (groupIndex: number, remaining: number): { score: number; groups: number[] } => {
    if (groupIndex === spec.handSizes.length) return { score: 0, groups: [] };
    const key = `${groupIndex}:${remaining}`;
    const cached = memo.get(key);
    if (cached) return cached;
    const size = spec.handSizes[groupIndex]!;
    let best = { score: Number.NEGATIVE_INFINITY, groups: [] as number[] };
    for (const groupMask of combinations(remaining, size, cards.length)) {
      const hand = cards.filter((_, index) => groupMask & (1 << index));
      const tail = solve(groupIndex + 1, remaining ^ groupMask);
      const score = groupValue(hand, categoryOrder, rules) + tail.score;
      if (score > best.score) best = { score, groups: [groupMask, ...tail.groups] };
    }
    memo.set(key, best);
    return best;
  };

  const best = solve(0, fullMask);
  const used = best.groups.reduce((mask, group) => mask | group, 0);
  const hands = best.groups.map((mask) => cards.filter((_, index) => mask & (1 << index)));
  const discards = cards.filter((_, index) => !(used & (1 << index)));
  const result = { hands, discards };
  if (!validateArrangement(cards, result, spec)) throw new Error('Arrangement search returned an invalid layout.');
  return result;
}

export function randomArrangement(cards: readonly Card[], spec: ArrangementSpec, seed: number): HandArrangement {
  if (cards.length !== spec.cardCount) throw new Error(`A ${spec.game} arrangement requires ${spec.cardCount} cards.`);
  const shuffled = seededShuffle(cards, seed);
  let cursor = 0;
  const hands = spec.handSizes.map((size) => {
    const hand = shuffled.slice(cursor, cursor + size);
    cursor += size;
    return hand;
  });
  return { hands, discards: shuffled.slice(cursor) };
}

function botArrangement(
  cards: readonly Card[],
  spec: ArrangementSpec,
  difficulty: ArrangementState['difficulty'],
  seed: number,
  categoryOrder: readonly PattiCategory[],
  rules: TeenPattiRules,
): HandArrangement {
  if (difficulty === 'easy') return randomArrangement(cards, spec, seed);
  if (difficulty === 'hard') return suggestArrangement(cards, spec, categoryOrder, rules);
  let best = randomArrangement(cards, spec, seed);
  let bestScore = arrangementScore(best, categoryOrder, rules);
  for (let attempt = 1; attempt < 24; attempt += 1) {
    const candidate = randomArrangement(cards, spec, seed + attempt * 7919);
    const score = arrangementScore(candidate, categoryOrder, rules);
    if (score > bestScore) {
      best = candidate;
      bestScore = score;
    }
  }
  return best;
}

export function scoreArrangements(
  layouts: readonly HandArrangement[],
  spec: ArrangementSpec,
  categoryOrder: readonly PattiCategory[] = DEFAULT_CATEGORY_ORDER,
  rules: TeenPattiRules = { a23Low: true },
): number[] {
  const scores = layouts.map(() => 0);
  const soloWins = layouts.map(() => 0);
  const positionCount = spec.handSizes.length;
  for (let position = 0; position < positionCount; position += 1) {
    const hands = layouts.map((layout) => layout.hands[position]!);
    const top = hands.reduce((winner, hand) => compareArrangementHands(hand, hands[winner]!, categoryOrder) > 0
      ? hands.indexOf(hand)
      : winner, 0);
    const winners = hands.flatMap((hand, index) =>
      compareArrangementHands(hand, hands[top]!, categoryOrder, rules) === 0 ? [index] : [],
    );
    winners.forEach((index) => { scores[index] += 1; });
    if (winners.length === 1) soloWins[winners[0]!] += 1;
  }
  const fullWins = soloWins.map((score) => score === positionCount);
  if (fullWins.some(Boolean)) {
    fullWins.forEach((isSweep, index) => {
      if (isSweep) scores[index] += spec.sweepBonus;
    });
  }
  return scores;
}

export function createArrangementGame(
  game: ArrangementSpec['game'],
  seed = Date.now(),
  difficulty: ArrangementState['difficulty'] = 'medium',
  roundLimit = 3,
  categoryOrder: PattiCategory[] = DEFAULT_CATEGORY_ORDER,
  sweepBonus = 3,
  teenPattiRules: TeenPattiRules = { a23Low: true },
): ArrangementState {
  const spec = { ...ARRANGEMENT_SPECS[game], sweepBonus: Math.max(0, Math.min(10, sweepBonus)) };
  const deck = seededShuffle(full52(), seed);
  const handsByPlayer = Array.from({ length: spec.playerCount }, (_, index) =>
    deck.slice(index * spec.cardCount, (index + 1) * spec.cardCount),
  );
  const layouts = handsByPlayer.map((cards, index) =>
    botArrangement(cards, spec, index === 0 ? 'hard' : difficulty, seed + index * 97, categoryOrder, teenPattiRules),
  );
  return {
    game,
    difficulty,
    roundLimit: Math.max(1, Math.min(10, Math.floor(roundLimit))),
    round: 1,
    handsByPlayer,
    layouts,
    scores: Array(spec.playerCount).fill(0) as number[],
    roundScores: null,
    revealIndex: 0,
    status: 'arranging',
    seed,
    categoryOrder: [...categoryOrder],
    sweepBonus: spec.sweepBonus,
    teenPattiRules: { ...teenPattiRules },
  };
}

function finishArrangement(state: ArrangementState): ArrangementState {
  const spec = { ...ARRANGEMENT_SPECS[state.game], sweepBonus: state.sweepBonus };
  const layouts = [...state.layouts];
  const cards = state.handsByPlayer[0]!;
  let cursor = 0;
  const hands = spec.handSizes.map((size) => {
    const hand = cards.slice(cursor, cursor + size);
    cursor += size;
    return hand;
  });
  layouts[0] = { hands, discards: cards.slice(cursor) };
  return {
    ...state,
    layouts,
    roundScores: scoreArrangements(layouts, spec, state.categoryOrder, state.teenPattiRules),
    status: 'revealing',
    revealIndex: 0,
  };
}

export function arrangementReducer(state: ArrangementState, action: ArrangementAction): ArrangementState {
  if (state.status === 'arranging' && action.type === 'swap') {
    const cards = state.handsByPlayer[0]!;
    if (
      action.first === action.second ||
      action.first < 0 ||
      action.second < 0 ||
      action.first >= cards.length ||
      action.second >= cards.length
    ) return state;
    const next = [...cards];
    [next[action.first], next[action.second]] = [next[action.second]!, next[action.first]!];
    return { ...state, handsByPlayer: [next, ...state.handsByPlayer.slice(1)] };
  }
  if (state.status === 'arranging' && action.type === 'suggest') {
    const arrangement = suggestArrangement(
      state.handsByPlayer[0]!,
      ARRANGEMENT_SPECS[state.game],
      state.categoryOrder,
      state.teenPattiRules,
    );
    return {
      ...state,
      handsByPlayer: [
        [...arrangement.hands.flat(), ...arrangement.discards],
        ...state.handsByPlayer.slice(1),
      ],
    };
  }
  if (state.status === 'arranging' && action.type === 'restore') {
    // Undo: put back the human's earlier card order.
    if (action.cards.length !== state.handsByPlayer[0]!.length) return state;
    return { ...state, handsByPlayer: [[...action.cards], ...state.handsByPlayer.slice(1)] };
  }
  if (state.status === 'arranging' && action.type === 'submit') return finishArrangement(state);
  if (state.status === 'arranging' && action.type === 'timeout') {
    const arrangement = suggestArrangement(
      state.handsByPlayer[0]!,
      ARRANGEMENT_SPECS[state.game],
      state.categoryOrder,
      state.teenPattiRules,
    );
    const suggestedState = {
      ...state,
      handsByPlayer: [
        [...arrangement.hands.flat(), ...arrangement.discards],
        ...state.handsByPlayer.slice(1),
      ],
    };
    return finishArrangement(suggestedState);
  }
  if (state.status === 'revealing' && action.type === 'reveal-next') {
    const nextReveal = state.revealIndex + 1;
    const spec = ARRANGEMENT_SPECS[state.game];
    if (nextReveal < spec.handSizes.length) return { ...state, revealIndex: nextReveal };
    const scores = state.scores.map((score, index) => score + (state.roundScores?.[index] ?? 0));
    return { ...state, scores, status: 'round-complete' };
  }
  if (state.status === 'round-complete' && action.type === 'next-round') {
    if (state.round >= state.roundLimit) return { ...state, status: 'complete' };
    const next = createArrangementGame(
      state.game,
      state.seed + state.round * 104729,
      state.difficulty,
      state.roundLimit,
      state.categoryOrder,
      state.sweepBonus,
      state.teenPattiRules,
    );
    return {
      ...next,
      round: state.round + 1,
      scores: state.scores,
    };
  }
  return state;
}

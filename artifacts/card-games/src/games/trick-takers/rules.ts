import { deck30, seededShuffle, type Card, type Suit } from '../../core/cards';
import { legalPlays, trickWinnerIndex, type PlayedCard } from '../../core/trick';

export type TrickGameId = '7-8' | '3-2-5';
export type BotDifficulty = 'easy' | 'medium' | 'hard';
export type TrickStage = 'call-trump' | 'playing' | 'deal-complete' | 'match-complete';

export type TableStack = {
  cards: Card[];
  revealedTop: boolean;
};

export type PullExchange = {
  from: number;
  to: number;
  count: number;
};

export type TrickGameState = {
  game: TrickGameId;
  seed: number;
  stage: TrickStage;
  dealer: number;
  caller: number;
  currentPlayer: number;
  targets: number[];
  trump: Suit | null;
  difficulty: BotDifficulty;
  pullingEnabled: boolean;
  roundNumber: number;
  roundLimit: number;
  hands: Card[][];
  stacks: TableStack[][];
  callHands: Card[][];
  undealt: Card[];
  trick: PlayedCard[];
  lastTrick: PlayedCard[];
  trickLeader: number;
  tricksCompleted: number;
  tricksTaken: number[];
  playedCards: Card[];
  voidSuits: Suit[][];
  pulls: PullExchange[];
  previousTricks: number[] | null;
  roundScores: number[] | null;
  matchScores: number[];
  winner: number | null;
  lastMessage: string;
};

export type TrickGameAction =
  | { type: 'call-trump'; suit: Suit }
  | { type: 'play-card'; card: Card; stackIndex?: number }
  | { type: 'next-deal' };

export const SUITS: Suit[] = ['S', 'H', 'D', 'C'];
const cardKey = (card: Card) => `${card.suit}${card.rank}`;
const sameCard = (first: Card, second: Card) => cardKey(first) === cardKey(second);

export function targetOrder(game: TrickGameId, dealer: number): number[] {
  if (game === '7-8') return Array.from({ length: 2 }, (_, player) => player === dealer ? 7 : 8);
  const targets = Array(3).fill(0) as number[];
  targets[dealer] = 2;
  targets[(dealer + 1) % 3] = 5;
  targets[(dealer + 2) % 3] = 3;
  return targets;
}

/** 7-8: the non-dealer calls trump (Pagat). 3-2-5: the dealer-right player calls. */
export function trumpCaller(game: TrickGameId, dealer: number): number {
  return game === '7-8' ? (dealer + 1) % 2 : (dealer + 1) % 3;
}

/**
 * sevensTrump: in 7-8 the two Sevens are always trumps (Pagat). In 3-2-5 the base game has no
 * permanent trump Sevens, so pass false there.
 */
export function effectiveSuit(card: Card, trump: Suit | null, sevensTrump = true): Suit {
  return sevensTrump && card.rank === 7 && trump !== null ? trump : card.suit;
}

export function trumpStrength(card: Card, trump: Suit | null, sevensTrump = true): number {
  if (sevensTrump && card.rank === 7 && card.suit === 'H') return 100;
  if (sevensTrump && card.rank === 7 && card.suit === 'S') return 99;
  return card.rank;
}

export function cardPower(card: Card, trump: Suit | null, sevensTrump = true): number {
  return trump !== null && effectiveSuit(card, trump, sevensTrump) === trump
    ? trumpStrength(card, trump, sevensTrump)
    : card.rank;
}

export function pullExchanges(previousTricks: readonly number[] | null, targets: readonly number[]): PullExchange[] {
  if (!previousTricks || previousTricks.length !== targets.length) return [];
  const over = previousTricks.map((tricks, player) => Math.max(0, tricks - targets[player]!));
  const under = previousTricks.map((tricks, player) => Math.max(0, targets[player]! - tricks));
  const exchanges: PullExchange[] = [];
  for (let from = 0; from < over.length; from += 1) {
    for (let to = 0; to < under.length && over[from]! > 0; to += 1) {
      if (from === to || under[to]! <= 0) continue;
      const count = Math.min(over[from]!, under[to]!);
      if (count > 0) {
        exchanges.push({ from, to, count });
        over[from]! -= count;
        under[to]! -= count;
      }
    }
  }
  return exchanges;
}

export function scoreTrickDeal(
  game: TrickGameId,
  tricksTaken: readonly number[],
  targets: readonly number[],
): { scores: number[]; winner: number | null } {
  if (game === '3-2-5') {
    // Pagat: one point per trick taken. Quotas only decide pulling. The most tricks wins the deal.
    const scores = [...tricksTaken];
    const top = Math.max(...scores);
    const leaders = scores.flatMap((score, player) => (score === top ? [player] : []));
    return { scores, winner: leaders.length === 1 ? leaders[0]! : null };
  }
  const scores = tricksTaken.map((tricks, player) => tricks - targets[player]!);
  if (scores.every((score) => score === 0)) return { scores, winner: null };
  const winner = game === '7-8'
    ? scores.reduce((best, score, player) => score > scores[best]! ? player : best, 0)
    : scores.some((score) => score > 0)
      ? scores.reduce((best, score, player) => score > scores[best]! ? player : best, 0)
      : null;
  return { scores, winner };
}

function applyPulls(
  firstHands: Card[][],
  exchanges: readonly PullExchange[],
  seed: number,
): Card[][] {
  const hands = firstHands.map((hand) => [...hand]);
  exchanges.forEach((exchange, index) => {
    const from = seededShuffle(hands[exchange.from]!, seed + index * 53);
    const to = seededShuffle(hands[exchange.to]!, seed + index * 79 + 1);
    const sentFrom = from.splice(0, exchange.count);
    const sentTo = to.splice(0, exchange.count);
    hands[exchange.from] = [...from, ...sentTo];
    hands[exchange.to] = [...to, ...sentFrom];
  });
  return hands;
}

/** 7-8 table stacks (Pagat): five stacks of two cards, the top one face up. Each stack is [covered, top]. */
function stacksFromTen(cards: readonly Card[]): TableStack[] {
  if (cards.length !== 10) throw new Error('7–8 table stacks require exactly 10 cards per player.');
  return Array.from({ length: 5 }, (_, index) => ({
    cards: cards.slice(index * 2, index * 2 + 2),
    revealedTop: true,
  }));
}

function dealInitialFive(
  game: TrickGameId,
  seed: number,
  dealer: number,
  difficulty: BotDifficulty,
  pullingEnabled: boolean,
  roundLimit: number,
  roundNumber: number,
  previousTricks: number[] | null,
  matchScores: number[],
): TrickGameState {
  const playerCount = game === '7-8' ? 2 : 3;
  const deck = seededShuffle(deck30(), seed);
  const rawHands = Array.from({ length: playerCount }, (_, player) =>
    deck.slice(player * 5, player * 5 + 5));
  const targets = targetOrder(game, dealer);
  const pulls = pullingEnabled ? pullExchanges(previousTricks, targets) : [];
  const hands = applyPulls(rawHands, pulls, seed + 17);
  const caller = trumpCaller(game, dealer);
  return {
    game,
    seed,
    stage: 'call-trump',
    dealer,
    caller,
    currentPlayer: caller,
    targets,
    trump: null,
    difficulty,
    pullingEnabled,
    roundNumber,
    roundLimit,
    hands,
    stacks: Array.from({ length: playerCount }, () => []),
    callHands: hands.map((hand) => [...hand]),
    undealt: deck.slice(playerCount * 5),
    trick: [],
    lastTrick: [],
    trickLeader: caller,
    tricksCompleted: 0,
    tricksTaken: Array(playerCount).fill(0) as number[],
    playedCards: [],
    voidSuits: Array.from({ length: playerCount }, () => [] as Suit[]),
    pulls,
    previousTricks,
    roundScores: null,
    matchScores: [...matchScores],
    winner: null,
    lastMessage: pulls.length > 0
      ? 'Pulling is complete. The caller chooses trump.'
      : 'The caller chooses trump from the first five cards.',
  };
}

export function createTrickGame(
  game: TrickGameId,
  seed = Date.now(),
  difficulty: BotDifficulty = 'medium',
  pullingEnabled = true,
  roundLimit = 3,
  dealer = 0,
  previousTricks: number[] | null = null,
  matchScores?: number[],
  roundNumber = 1,
): TrickGameState {
  const players = game === '7-8' ? 2 : 3;
  return dealInitialFive(
    game,
    seed,
    dealer % players,
    difficulty,
    pullingEnabled,
    Math.max(1, Math.min(10, Math.floor(roundLimit))),
    roundNumber,
    previousTricks,
    matchScores ?? Array(players).fill(0) as number[],
  );
}

export function legalTrickCards(state: TrickGameState, player = state.currentPlayer): Card[] {
  if (state.stage !== 'playing' || player !== state.currentPlayer) return [];
  // 7-8: the hand plus the face-up top card of each stack. 3-2-5: the hand.
  const options = state.game === '7-8'
    ? [
        ...state.hands[player]!,
        ...state.stacks[player]!
          .filter((stack) => stack.revealedTop && stack.cards.length > 0)
          .map((stack) => stack.cards[stack.cards.length - 1]!),
      ]
    : state.hands[player]!;
  const ledSuit = state.trick.length > 0 ? effectiveSuit(state.trick[0]!.card, state.trump, state.game === '7-8') : null;
  return legalPlays(options, ledSuit, (card) => effectiveSuit(card, state.trump, state.game === '7-8'));
}

function makeTrumpOrder(trump: Suit, sevensTrump: boolean) {
  return (card: Card) => trumpStrength(card, trump, sevensTrump);
}

function makeEffectiveSuit(trump: Suit, sevensTrump: boolean) {
  return (card: Card) => effectiveSuit(card, trump, sevensTrump);
}

function finishDeal(state: TrickGameState, tricksTaken: number[]): TrickGameState {
  const { scores: roundScores, winner } = scoreTrickDeal(state.game, tricksTaken, state.targets);
  const matchScores = state.matchScores.map((score, player) => score + roundScores[player]!);
  const final = state.roundNumber >= state.roundLimit;
  const summary = tricksTaken
    .map((tricks, player) => `P${player + 1} ${tricks}/${state.targets[player]!} (${roundScores[player]! >= 0 ? '+' : ''}${roundScores[player]})`)
    .join(' · ');
  return {
    ...state,
    stage: final ? 'match-complete' : 'deal-complete',
    tricksTaken,
    roundScores,
    matchScores,
    previousTricks: [...tricksTaken],
    winner,
    lastMessage: winner === null ? `Deal tied. ${summary}` : `Player ${winner + 1} took the deal. ${summary}`,
  };
}

function playCard(state: TrickGameState, action: Extract<TrickGameAction, { type: 'play-card' }>): TrickGameState {
  const player = state.currentPlayer;
  const legal = legalTrickCards(state, player);
  if (!legal.some((card) => sameCard(card, action.card))) return state;
  const ledSuit = state.trick.length > 0 ? effectiveSuit(state.trick[0]!.card, state.trump, state.game === '7-8') : null;
  const cardSuit = effectiveSuit(action.card, state.trump, state.game === '7-8');
  const trick = [...state.trick, { player, card: action.card }];
  const playedCards = [...state.playedCards, action.card];
  const voidSuits = state.voidSuits.map((suits) => [...suits]);
  if (ledSuit !== null && cardSuit !== ledSuit && !voidSuits[player]!.includes(ledSuit)) {
    voidSuits[player]!.push(ledSuit);
  }

  if (state.game === '7-8' && action.stackIndex !== undefined) {
    const stackIndex = action.stackIndex;
    const stack = state.stacks[player]?.[stackIndex];
    if (!stack || !stack.revealedTop || !sameCard(stack.cards[stack.cards.length - 1]!, action.card)) return state;
    const stacks = state.stacks.map((playerStacks) => playerStacks.map((item) => ({ ...item, cards: [...item.cards] })));
    const playedStack = stacks[player]![stackIndex]!;
    playedStack.cards.pop();
    playedStack.revealedTop = false;
    return completeOrContinue(state, { ...state, stacks, trick, playedCards, voidSuits }, player);
  }

  const handIndex = state.hands[player]!.findIndex((card) => sameCard(card, action.card));
  if (handIndex < 0) return state;
  const hands = state.hands.map((hand) => [...hand]);
  hands[player]!.splice(handIndex, 1);
  return completeOrContinue(state, { ...state, hands, trick, playedCards, voidSuits }, player);
}

function completeOrContinue(state: TrickGameState, next: TrickGameState, lastPlayer: number): TrickGameState {
  const playerCount = state.game === '7-8' ? 2 : 3;
  if (next.trick.length < playerCount) {
    const nextPlayer = state.game === '7-8'
      ? (lastPlayer + 1) % playerCount
      : (lastPlayer + playerCount - 1) % playerCount;
    return { ...next, currentPlayer: nextPlayer };
  }
  const ledSuit = effectiveSuit(next.trick[0]!.card, next.trump, next.game === '7-8');
  const winnerIndex = trickWinnerIndex(
    next.trick,
    ledSuit,
    next.trump,
    makeTrumpOrder(next.trump!, next.game === '7-8'),
    makeEffectiveSuit(next.trump!, next.game === '7-8'),
  );
  const winner = next.trick[winnerIndex]!.player;
  const tricksTaken = [...next.tricksTaken];
  tricksTaken[winner] += 1;
  const tricksCompleted = next.tricksCompleted + 1;
  const totalTricks = state.game === '7-8' ? 15 : 10;
  const stacks = state.game === '7-8'
    ? next.stacks.map((playerStacks) => playerStacks.map((stack) => ({
        ...stack,
        revealedTop: stack.cards.length > 0,
      })))
    : next.stacks;
  const completed = {
    ...next,
    stacks,
    trick: [],
    lastTrick: next.trick,
    trickLeader: winner,
    currentPlayer: winner,
    tricksTaken,
    tricksCompleted,
    lastMessage: `Player ${winner + 1} won trick ${tricksCompleted}.`,
  };
  return tricksCompleted >= totalTricks ? finishDeal(completed, tricksTaken) : completed;
}

export function trickGameReducer(state: TrickGameState, action: TrickGameAction): TrickGameState {
  if (action.type === 'next-deal' && state.stage === 'deal-complete') {
    const dealer = (state.dealer + 1) % state.targets.length;
    return createTrickGame(
      state.game,
      state.seed + 104729,
      state.difficulty,
      state.pullingEnabled,
      state.roundLimit,
      dealer,
      state.tricksTaken,
      state.matchScores,
      state.roundNumber + 1,
    );
  }
  if (action.type === 'call-trump' && state.stage === 'call-trump' && state.currentPlayer === state.caller) {
    if (!SUITS.includes(action.suit)) return state;
    const stacks = state.game === '7-8'
      ? state.hands.map((_, player) => stacksFromTen(state.undealt.slice(player * 10, player * 10 + 10)))
      : state.stacks;
    // 7-8 keeps each player's five hand cards; 3-2-5 adds the next cards to the hand.
    const hands = state.game === '3-2-5'
      ? state.hands.map((hand, player) => [
          ...hand,
          ...state.undealt.slice(player * 5, player * 5 + 5),
        ])
      : state.game === '7-8'
        ? state.hands.map((hand) => [...hand])
        : state.hands.map(() => []);
    // The caller leads the first trick in 7-8 (non-dealer), and in 3-2-5.
    const startPlayer = state.caller;
    return {
      ...state,
      stage: 'playing',
      trump: action.suit,
      stacks,
      hands,
      undealt: [],
      currentPlayer: startPlayer,
      trickLeader: startPlayer,
      lastMessage: `Trump is ${action.suit}. Player ${startPlayer + 1} leads.`,
    };
  }
  if (action.type === 'play-card' && state.stage === 'playing') return playCard(state, action);
  return state;
}

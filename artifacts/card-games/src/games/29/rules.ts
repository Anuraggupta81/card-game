import { deck32, seededShuffle, type Card, type Suit } from '../../core/cards';
import { legalPlays, trickWinnerIndex, type PlayedCard } from '../../core/trick';

export type PartnershipDifficulty = 'easy' | 'medium' | 'hard';
export type TeamId = 0 | 1;
export type TwentyNineStage =
  | 'auction'
  | 'choose-trump'
  | 'double'
  | 'redouble'
  | 'playing'
  | 'deal-complete'
  | 'match-complete';

export type TwentyNineState = {
  game: '29';
  seed: number;
  difficulty: PartnershipDifficulty;
  stage: TwentyNineStage;
  dealer: number;
  currentPlayer: number;
  highestBid: number | null;
  bidder: number | null;
  passed: boolean[];
  hands: Card[][];
  undealt: Card[];
  trump: Suit | null;
  trumpRevealed: boolean;
  firstVoidPlayer: number | null;
  doubleRedoubleEnabled: boolean;
  lastTrickPointEnabled: boolean;
  multiplier: 1 | 2 | 4;
  trick: PlayedCard[];
  trickHistory: PlayedCard[][];
  tricksCompleted: number;
  tricksTaken: number[];
  playedCards: Card[];
  voidSuits: Suit[][];
  teamCardPoints: [number, number];
  teamWonAfterReveal: [boolean, boolean];
  pairDeclared: boolean;
  lastTrickWinner: number | null;
  teamScores: [number, number];
  dealNumber: number;
  matchWinner: TeamId | null;
  /** Every bid and pass in the current auction, in order, for the table to show. */
  bidLog: string[];
  lastMessage: string;
};

export type TwentyNineAction =
  | { type: 'bid'; amount: number }
  | { type: 'pass' }
  | { type: 'choose-trump'; suit: Suit }
  | { type: 'double' }
  | { type: 'redouble' }
  | { type: 'continue' }
  | { type: 'reveal-trump' }
  | { type: 'play-card'; card: Card }
  | { type: 'declare-pair'; player: number }
  | { type: 'next-deal' };

export const TWENTY_NINE_SEATS = ['South', 'West', 'North', 'East'] as const;
export const TWENTY_NINE_SUITS: Suit[] = ['S', 'H', 'D', 'C'];

const cardKey = (card: Card) => `${card.suit}${card.rank}`;
const sameCard = (first: Card, second: Card) => cardKey(first) === cardKey(second);

export function teamOf(player: number): TeamId {
  return player % 2 === 0 ? 0 : 1;
}

/** Strength from low to high: 7, 8, Q, K, 10, A, 9, J. */
export function twentyNineCardOrder(card: Card): number {
  const order: Record<number, number> = {
    7: 1,
    8: 2,
    12: 3,
    13: 4,
    10: 5,
    14: 6,
    9: 7,
    11: 8,
  };
  return order[card.rank] ?? 0;
}

export function twentyNineCardPoints(card: Card): number {
  if (card.rank === 11) return 3;
  if (card.rank === 9) return 2;
  return card.rank === 14 || card.rank === 10 ? 1 : 0;
}

function dealRoundRobin(
  deck: readonly Card[],
  hands: Card[][],
  dealer: number,
  cardsPerPlayer: number,
): { hands: Card[][]; undealt: Card[] } {
  const nextHands = hands.map((hand) => [...hand]);
  let cursor = 0;
  for (let card = 0; card < cardsPerPlayer; card += 1) {
    for (let offset = 1; offset <= 4; offset += 1) {
      nextHands[(dealer + offset) % 4]!.push(deck[cursor++]!);
    }
  }
  return { hands: nextHands, undealt: deck.slice(cursor) };
}

function startAuction(
  seed: number,
  difficulty: PartnershipDifficulty,
  dealer: number,
  teamScores: [number, number],
  dealNumber: number,
  doubleRedoubleEnabled: boolean,
  lastTrickPointEnabled: boolean,
): TwentyNineState {
  const deck = seededShuffle(deck32(), seed);
  const initialDeal = dealRoundRobin(deck, Array.from({ length: 4 }, () => []), dealer, 4);
  return {
    game: '29',
    seed,
    difficulty,
    stage: 'auction',
    dealer,
    currentPlayer: (dealer + 1) % 4,
    highestBid: null,
    bidder: null,
    passed: [false, false, false, false],
    hands: initialDeal.hands,
    undealt: initialDeal.undealt,
    trump: null,
    trumpRevealed: false,
    firstVoidPlayer: null,
    doubleRedoubleEnabled,
    lastTrickPointEnabled,
    multiplier: 1,
    trick: [],
    trickHistory: [],
    tricksCompleted: 0,
    tricksTaken: [0, 0, 0, 0],
    playedCards: [],
    voidSuits: [[], [], [], []],
    teamCardPoints: [0, 0],
    teamWonAfterReveal: [false, false],
    pairDeclared: false,
    lastTrickWinner: null,
    teamScores: [...teamScores],
    dealNumber,
    matchWinner: null,
    bidLog: [],
    lastMessage: `Deal ${dealNumber}. Bidding starts with ${TWENTY_NINE_SEATS[(dealer + 1) % 4]}.`,
  };
}

export function createTwentyNineGame(
  seed = Date.now(),
  difficulty: PartnershipDifficulty = 'medium',
  options: {
    dealer?: number;
    teamScores?: [number, number];
    dealNumber?: number;
    doubleRedoubleEnabled?: boolean;
    lastTrickPointEnabled?: boolean;
  } = {},
): TwentyNineState {
  return startAuction(
    seed,
    difficulty,
    ((options.dealer ?? 0) + 4) % 4,
    options.teamScores ?? [0, 0],
    options.dealNumber ?? 1,
    options.doubleRedoubleEnabled ?? false,
    options.lastTrickPointEnabled ?? true,
  );
}

function nextUnpassed(passed: readonly boolean[], from: number): number {
  for (let offset = 1; offset <= 4; offset += 1) {
    const candidate = (from + offset) % 4;
    if (!passed[candidate]) return candidate;
  }
  return from;
}

function onlyBidderLeft(passed: readonly boolean[], bidder: number | null): boolean {
  return bidder !== null && passed.every((didPass, player) => player === bidder || didPass);
}

/**
 * Cards a player may play. Follow the led suit if able. If not, and trump is revealed and held,
 * play trump. Otherwise any card may be played.
 */
function playableCards(state: TwentyNineState, player: number, ledSuit: Suit | null): Card[] {
  const hand = state.hands[player]!;
  if (ledSuit === null) return [...hand];
  if (hand.some((card) => card.suit === ledSuit)) return hand.filter((card) => card.suit === ledSuit);
  if (state.trumpRevealed && state.trump) {
    const trumps = hand.filter((card) => card.suit === state.trump);
    if (trumps.length > 0) return trumps;
  }
  return [...hand];
}

function canReveal(state: TwentyNineState, player: number): boolean {
  // Any player who cannot follow the led suit may reveal trump while it is still hidden.
  if (state.stage !== 'playing' || state.trumpRevealed) return false;
  const ledSuit = state.trick[0]?.card.suit;
  return ledSuit !== undefined && !state.hands[player]!.some((card) => card.suit === ledSuit);
}

function hasTrumpPair(state: TwentyNineState, player: number): boolean {
  if (!state.trump) return false;
  return state.hands[player]!.some((card) => card.suit === state.trump && card.rank === 13) &&
    state.hands[player]!.some((card) => card.suit === state.trump && card.rank === 12);
}

export function legalMoves(state: TwentyNineState, player = state.currentPlayer): TwentyNineAction[] {
  if (state.stage === 'auction' && player === state.currentPlayer && !state.passed[player]) {
    const minimum = state.highestBid === null ? 16 : state.highestBid + 1;
    return [
      ...Array.from({ length: Math.max(0, 29 - minimum) }, (_, index) => ({
        type: 'bid' as const,
        amount: minimum + index,
      })),
      { type: 'pass' },
    ];
  }
  if (state.stage === 'choose-trump' && player === state.bidder) {
    return TWENTY_NINE_SUITS.map((suit) => ({ type: 'choose-trump', suit }));
  }
  if (state.stage === 'double' && player === state.currentPlayer) {
    return [{ type: 'double' }, { type: 'continue' }];
  }
  if (state.stage === 'redouble' && player === state.currentPlayer) {
    return [{ type: 'redouble' }, { type: 'continue' }];
  }
  if (state.stage !== 'playing') {
    return state.stage === 'deal-complete' ? [{ type: 'next-deal' }] : [];
  }

  const moves: TwentyNineAction[] = [];
  const team = teamOf(player);
  if (
    !state.pairDeclared &&
    state.teamWonAfterReveal[team] &&
    hasTrumpPair(state, player)
  ) {
    moves.push({ type: 'declare-pair', player });
  }

  if (player !== state.currentPlayer) return moves;
  const ledSuit = state.trick[0]?.card.suit ?? null;
  if (ledSuit !== null && !state.trumpRevealed && canReveal(state, player)) {
    if (player === state.bidder) return [{ type: 'reveal-trump' }];
    moves.push({ type: 'reveal-trump' });
  }
  const legal = playableCards(state, player, ledSuit);
  moves.push(...legal.map((card) => ({ type: 'play-card' as const, card })));
  return moves;
}

function finishDeal(state: TwentyNineState): TwentyNineState {
  const biddingTeam = teamOf(state.bidder!);
  const target = state.highestBid!;
  const made = state.teamCardPoints[biddingTeam] >= target;
  const delta = (made ? 1 : -1) * state.multiplier;
  // Only the team that set trump is scored: +1 (or +2 doubled, +4 redoubled) when made, and the
  // same amount taken away when missed. The other team's score does not change.
  const teamScores: [number, number] = [
    state.teamScores[0] + (biddingTeam === 0 ? delta : 0),
    state.teamScores[1] + (biddingTeam === 1 ? delta : 0),
  ];
  const matchWinner: TeamId | null =
    teamScores[biddingTeam] >= 6
      ? biddingTeam
      : teamScores[biddingTeam] <= -6
        ? (1 - biddingTeam) as TeamId
        : null;
  return {
    ...state,
    stage: matchWinner === null ? 'deal-complete' : 'match-complete',
    teamScores,
    matchWinner,
    lastMessage: `${made ? 'Contract made' : 'Contract missed'}: Team ${biddingTeam + 1} took ${state.teamCardPoints[biddingTeam]} card points against ${target}. ${matchWinner === null ? '' : `Team ${matchWinner + 1} wins the match.`}`,
  };
}

function completeTrick(state: TwentyNineState, trick: PlayedCard[], revealed: boolean): TwentyNineState {
  const ledSuit = trick[0]!.card.suit;
  const trump = revealed ? state.trump : null;
  const winnerIndex = trickWinnerIndex(
    trick,
    ledSuit,
    trump,
    twentyNineCardOrder,
    (card) => card.suit,
    twentyNineCardOrder,
  );
  const winner = trick[winnerIndex]!.player;
  const team = teamOf(winner);
  const tricksTaken = [...state.tricksTaken];
  tricksTaken[winner] += 1;
  const trickHistory = [...state.trickHistory, trick];
  const points = trick.reduce((sum, play) => sum + twentyNineCardPoints(play.card), 0);
  const teamCardPoints: [number, number] = [...state.teamCardPoints];
  teamCardPoints[team] += points;
  const teamWonAfterReveal: [boolean, boolean] = [...state.teamWonAfterReveal];
  if (revealed) teamWonAfterReveal[team] = true;
  const tricksCompleted = state.tricksCompleted + 1;
  const lastTrickWinner = tricksCompleted === 8 ? winner : state.lastTrickWinner;
  // The team that wins the last trick gets one extra point, so the card points total 29.
  if (tricksCompleted === 8) teamCardPoints[team] += 1;
  const completed = {
    ...state,
    stage: 'playing' as const,
    trick: [],
    trickHistory,
    tricksCompleted,
    tricksTaken,
    teamCardPoints,
    teamWonAfterReveal,
    lastTrickWinner,
    trumpRevealed: revealed,
    currentPlayer: winner,
    lastMessage: `${TWENTY_NINE_SEATS[winner]} won trick ${tricksCompleted}.`,
  };
  return tricksCompleted === 8 ? finishDeal(completed) : completed;
}

function playCard(state: TwentyNineState, card: Card): TwentyNineState {
  const player = state.currentPlayer;
  const legal = legalMoves(state, player).filter((move) => move.type === 'play-card');
  if (!legal.some((move) => move.type === 'play-card' && sameCard(move.card, card))) return state;
  const ledSuit = state.trick[0]?.card.suit ?? null;
  const isOffSuit = ledSuit !== null && card.suit !== ledSuit;
  const firstVoid = isOffSuit && state.firstVoidPlayer === null;
  const revealNow = firstVoid && player === state.bidder;
  const trumpRevealed = state.trumpRevealed || revealNow;
  const trick = [...state.trick, { player, card }];
  const hands = state.hands.map((hand) => [...hand]);
  const cardIndex = hands[player]!.findIndex((item) => sameCard(item, card));
  hands[player]!.splice(cardIndex, 1);
  const playedCards = [...state.playedCards, card];
  const voidSuits = state.voidSuits.map((suits) => [...suits]);
  if (isOffSuit && ledSuit && !voidSuits[player]!.includes(ledSuit)) voidSuits[player]!.push(ledSuit);
  const firstVoidPlayer = firstVoid ? player : state.firstVoidPlayer;
  const nextState = {
    ...state,
    hands,
    trick,
    playedCards,
    voidSuits,
    firstVoidPlayer,
    trumpRevealed,
    currentPlayer: (player + 1) % 4,
    lastMessage: revealNow ? `Trump is revealed as ${state.trump}.` : `${TWENTY_NINE_SEATS[player]} played.`,
  };
  return trick.length === 4
    ? completeTrick(nextState, trick, trumpRevealed)
    : nextState;
}

export function twentyNineReducer(
  state: TwentyNineState,
  action: TwentyNineAction,
): TwentyNineState {
  if (state.stage === 'auction' && action.type === 'pass' && !state.passed[state.currentPlayer]) {
    const passed = [...state.passed];
    passed[state.currentPlayer] = true;
    if (passed.every(Boolean)) {
      return startAuction(
        state.seed + 104729,
        state.difficulty,
        state.dealer,
        state.teamScores,
        state.dealNumber + 1,
        state.doubleRedoubleEnabled,
        state.lastTrickPointEnabled,
      );
    }
    if (onlyBidderLeft(passed, state.bidder)) {
      return {
        ...state,
        passed,
        stage: 'choose-trump',
        currentPlayer: state.bidder!,
        bidLog: [...(state.bidLog ?? []), `${TWENTY_NINE_SEATS[state.currentPlayer]} passes`],
        lastMessage: `${TWENTY_NINE_SEATS[state.bidder!]} wins the ${state.highestBid}-point contract and chooses trump.`,
      };
    }
    const currentPlayer = nextUnpassed(passed, state.currentPlayer);
    return {
      ...state,
      passed,
      currentPlayer,
      bidLog: [...(state.bidLog ?? []), `${TWENTY_NINE_SEATS[state.currentPlayer]} passes`],
      lastMessage: `${TWENTY_NINE_SEATS[state.currentPlayer]} passes.`,
    };
  }

  if (
    state.stage === 'auction' &&
    action.type === 'bid' &&
    !state.passed[state.currentPlayer] &&
    action.amount >= (state.highestBid ?? 15) + 1 &&
    action.amount >= 16 &&
    action.amount <= 28
  ) {
    const bidder = state.currentPlayer;
    const passed = [...state.passed];
    if (onlyBidderLeft(passed, bidder)) {
      return {
        ...state,
        highestBid: action.amount,
        bidder,
        stage: 'choose-trump',
        currentPlayer: bidder,
        bidLog: [...(state.bidLog ?? []), `${TWENTY_NINE_SEATS[bidder]} bids ${action.amount}`],
        lastMessage: `${TWENTY_NINE_SEATS[bidder]} holds the ${action.amount}-point contract and chooses trump.`,
      };
    }
    const currentPlayer = nextUnpassed(passed, bidder);
    return {
      ...state,
      highestBid: action.amount,
      bidder,
      passed,
      currentPlayer,
      bidLog: [...(state.bidLog ?? []), `${TWENTY_NINE_SEATS[bidder]} bids ${action.amount}`],
      lastMessage: `${TWENTY_NINE_SEATS[bidder]} bids ${action.amount}.`,
    };
  }

  if (state.stage === 'choose-trump' && action.type === 'choose-trump' && action.suit) {
    const dealt = dealRoundRobin(state.undealt, state.hands, state.dealer, 4);
    const biddingTeam = teamOf(state.bidder!);
    const firstOpponent = Array.from({ length: 4 }, (_, offset) => (state.bidder! + offset + 1) % 4)
      .find((player) => teamOf(player) !== biddingTeam)!;
    const shouldOfferDouble = state.doubleRedoubleEnabled;
    const leader = (state.dealer + 1) % 4;
    return {
      ...state,
      stage: shouldOfferDouble ? 'double' : 'playing',
      hands: dealt.hands,
      undealt: [],
      trump: action.suit,
      currentPlayer: shouldOfferDouble ? firstOpponent : leader,
      lastMessage: shouldOfferDouble
        ? `${TWENTY_NINE_SEATS[firstOpponent]} may double the contract.`
        : `${TWENTY_NINE_SEATS[leader]} leads. Trump stays hidden until revealed.`,
    };
  }

  if (state.stage === 'double' && action.type === 'double') {
    return {
      ...state,
      stage: 'redouble',
      multiplier: 2,
      currentPlayer: state.bidder!,
      lastMessage: `The contract is doubled. ${TWENTY_NINE_SEATS[state.bidder!]} may redouble.`,
    };
  }
  if (state.stage === 'double' && action.type === 'continue') {
    return {
      ...state,
      stage: 'playing',
      currentPlayer: (state.dealer + 1) % 4,
      lastMessage: `${TWENTY_NINE_SEATS[(state.dealer + 1) % 4]} leads.`,
    };
  }
  if (state.stage === 'redouble' && action.type === 'redouble') {
    return {
      ...state,
      stage: 'playing',
      multiplier: 4,
      currentPlayer: (state.dealer + 1) % 4,
      lastMessage: 'The contract is redoubled. Play begins.',
    };
  }
  if (state.stage === 'redouble' && action.type === 'continue') {
    return {
      ...state,
      stage: 'playing',
      currentPlayer: (state.dealer + 1) % 4,
      lastMessage: `${TWENTY_NINE_SEATS[(state.dealer + 1) % 4]} leads.`,
    };
  }
  if (
    state.stage === 'playing' &&
    action.type === 'reveal-trump' &&
    canReveal(state, state.currentPlayer)
  ) {
    return {
      ...state,
      trumpRevealed: true,
      lastMessage: `Trump is revealed as ${state.trump}. Trumps win from this trick onward.`,
    };
  }
  if (state.stage === 'playing' && action.type === 'play-card') return playCard(state, action.card);

  if (
    state.stage === 'playing' &&
    action.type === 'declare-pair' &&
    action.player >= 0 &&
    action.player < 4 &&
    legalMoves(state, action.player).some((move) => move.type === 'declare-pair')
  ) {
    const team = teamOf(action.player);
    const highestBid = team === teamOf(state.bidder!) ? Math.max(16, state.highestBid! - 4) : Math.min(28, state.highestBid! + 4);
    return {
      ...state,
      highestBid,
      pairDeclared: true,
      lastMessage: `Team ${team + 1} declares Pair. Contract is now ${highestBid}.`,
    };
  }

  if (state.stage === 'deal-complete' && action.type === 'next-deal') {
    return startAuction(
      state.seed + 104729,
      state.difficulty,
      (state.dealer + 1) % 4,
      state.teamScores,
      state.dealNumber + 1,
      state.doubleRedoubleEnabled,
      state.lastTrickPointEnabled,
    );
  }
  return state;
}


import { full52, mulberry32, seededShuffle, type Card, type Suit } from '../../core/cards';
import { legalPlays, trickWinnerIndex, type PlayedCard } from '../../core/trick';
import { teamOf, type PartnershipDifficulty, type TeamId } from '../29/rules';

export type DehlaStage = 'playing' | 'hand-complete' | 'match-complete';
export type DehlaDealPhase = 'first-five' | 'full-hand';

export type DehlaPakadState = {
  game: 'dehla-pakad';
  seed: number;
  difficulty: PartnershipDifficulty;
  stage: DehlaStage;
  dealPhase: DehlaDealPhase;
  dealer: number;
  dealerAfterHand: number;
  currentPlayer: number;
  hands: Card[][];
  undealt: Card[];
  trump: Suit | null;
  trumpSetBy: number | null;
  trick: PlayedCard[];
  trickHistory: PlayedCard[][];
  tricksPlayed: number;
  tricksTaken: number[];
  playedCards: Card[];
  voidSuits: Suit[][];
  centerPile: PlayedCard[];
  lastPileWinner: number | null;
  capturedByPlayer: Card[][];
  capturedTensByTeam: [number, number];
  lastTrickTeam: TeamId | null;
  twoTensWithLastTrick: boolean;
  kotTarget: number;
  handWinsByTeam: [number, number];
  handStreakTeam: TeamId | null;
  handStreak: number;
  kotsByTeam: [number, number];
  handWinner: TeamId | null;
  kotsAwardedThisHand: number;
  matchWinner: TeamId | null;
  handNumber: number;
  lastMessage: string;
};

export type DehlaPakadAction =
  | { type: 'play-card'; card: Card }
  | { type: 'next-hand' };

const cardKey = (card: Card) => `${card.suit}${card.rank}`;
const sameCard = (first: Card, second: Card) => cardKey(first) === cardKey(second);

export function isTen(card: Card): boolean {
  return card.rank === 10;
}

function dealCounterClockwise(
  deck: readonly Card[],
  hands: Card[][],
  dealer: number,
  cardsPerPlayer: number,
): { hands: Card[][]; undealt: Card[] } {
  const nextHands = hands.map((hand) => [...hand]);
  let cursor = 0;
  for (let card = 0; card < cardsPerPlayer; card += 1) {
    for (let offset = 1; offset <= 4; offset += 1) {
      nextHands[(dealer + 4 - offset) % 4]!.push(deck[cursor++]!);
    }
  }
  return { hands: nextHands, undealt: deck.slice(cursor) };
}

function startHand(
  seed: number,
  difficulty: PartnershipDifficulty,
  dealer: number,
  kotTarget: number,
  twoTensWithLastTrick: boolean,
  handWinsByTeam: [number, number],
  handStreakTeam: TeamId | null,
  handStreak: number,
  kotsByTeam: [number, number],
  handNumber: number,
): DehlaPakadState {
  const deck = seededShuffle(full52(), seed);
  const initialDeal = dealCounterClockwise(deck, Array.from({ length: 4 }, () => []), dealer, 5);
  return {
    game: 'dehla-pakad',
    seed,
    difficulty,
    stage: 'playing',
    dealPhase: 'first-five',
    dealer,
    dealerAfterHand: dealer,
    currentPlayer: (dealer + 3) % 4,
    hands: initialDeal.hands,
    undealt: initialDeal.undealt,
    trump: null,
    trumpSetBy: null,
    trick: [],
    trickHistory: [],
    tricksPlayed: 0,
    tricksTaken: [0, 0, 0, 0],
    playedCards: [],
    voidSuits: [[], [], [], []],
    centerPile: [],
    lastPileWinner: null,
    capturedByPlayer: [[], [], [], []],
    capturedTensByTeam: [0, 0],
    lastTrickTeam: null,
    twoTensWithLastTrick,
    kotTarget: Math.max(1, Math.min(9, Math.floor(kotTarget))),
    handWinsByTeam: [...handWinsByTeam],
    handStreakTeam,
    handStreak,
    kotsByTeam: [...kotsByTeam],
    handWinner: null,
    kotsAwardedThisHand: 0,
    matchWinner: null,
    handNumber,
    lastMessage: `Hand ${handNumber}. ${['South', 'West', 'North', 'East'][(dealer + 3) % 4]} leads with five cards.`,
  };
}

export function createDehlaPakadGame(
  seed = Date.now(),
  difficulty: PartnershipDifficulty = 'medium',
  options: {
    dealer?: number;
    kotTarget?: number;
    twoTensWithLastTrick?: boolean;
    handWinsByTeam?: [number, number];
    handStreakTeam?: TeamId | null;
    handStreak?: number;
    kotsByTeam?: [number, number];
    handNumber?: number;
  } = {},
): DehlaPakadState {
  return startHand(
    seed,
    difficulty,
    ((options.dealer ?? 0) + 4) % 4,
    options.kotTarget ?? 3,
    options.twoTensWithLastTrick ?? false,
    options.handWinsByTeam ?? [0, 0],
    options.handStreakTeam ?? null,
    options.handStreak ?? 0,
    options.kotsByTeam ?? [0, 0],
    options.handNumber ?? 1,
  );
}

export function legalMoves(state: DehlaPakadState, player = state.currentPlayer): DehlaPakadAction[] {
  if (state.stage !== 'playing' || player !== state.currentPlayer) return [];
  const ledSuit = state.trick[0]?.card.suit ?? null;
  return legalPlays(state.hands[player]!, ledSuit).map((card) => ({ type: 'play-card', card }));
}

function addCapturedCards(
  capturedByPlayer: Card[][],
  capturedTensByTeam: [number, number],
  player: number,
  pile: readonly PlayedCard[],
): { capturedByPlayer: Card[][]; capturedTensByTeam: [number, number] } {
  const cards = capturedByPlayer.map((hand) => [...hand]);
  const tens: [number, number] = [...capturedTensByTeam];
  const team = teamOf(player);
  for (const play of pile) {
    cards[player]!.push(play.card);
    if (isTen(play.card)) tens[team] += 1;
  }
  return { capturedByPlayer: cards, capturedTensByTeam: tens };
}

function fallbackTrump(state: DehlaPakadState, playedCards: readonly Card[]): Suit {
  if (playedCards.length === 0) return 'S';
  const random = mulberry32((state.seed + state.handNumber * 65537 + state.tricksPlayed * 131) >>> 0);
  return playedCards[Math.floor(random() * playedCards.length)]!.suit;
}

function finishHand(
  state: DehlaPakadState,
  capturedByPlayer: Card[][],
  capturedTensByTeam: [number, number],
  lastTrickTeam: TeamId,
): DehlaPakadState {
  let handWinner: TeamId | null = null;
  for (const team of [0, 1] as const) {
    const tens = capturedTensByTeam[team];
    if (tens >= 3 || (state.twoTensWithLastTrick && tens >= 2 && lastTrickTeam === team)) {
      handWinner = team;
      break;
    }
  }

  const handWinsByTeam: [number, number] = [...state.handWinsByTeam];
  let handStreakTeam = state.handStreakTeam;
  let handStreak = state.handStreak;
  let kotsAwarded = 0;
  if (handWinner === null) {
    handStreakTeam = null;
    handStreak = 0;
  } else {
    handWinsByTeam[handWinner] += 1;
    handStreak = state.handStreakTeam === handWinner ? state.handStreak + 1 : 1;
    handStreakTeam = handWinner;
    if (capturedTensByTeam[handWinner] === 4 || handStreak >= 7) kotsAwarded = 1;
  }

  const kotsByTeam: [number, number] = [...state.kotsByTeam];
  if (handWinner !== null) kotsByTeam[handWinner] += kotsAwarded;
  const matchWinner =
    kotsByTeam[0] >= state.kotTarget
      ? 0
      : kotsByTeam[1] >= state.kotTarget
        ? 1
        : null;
  const dealerAfterHand =
    handWinner !== null && handWinner === teamOf(state.dealer)
      ? (state.dealer + 3) % 4
      : state.dealer;
  return {
    ...state,
    stage: matchWinner === null ? 'hand-complete' : 'match-complete',
    capturedByPlayer,
    capturedTensByTeam,
    lastTrickTeam,
    handWinsByTeam,
    handStreakTeam,
    handStreak,
    kotsByTeam,
    handWinner,
    kotsAwardedThisHand: kotsAwarded,
    dealerAfterHand,
    matchWinner,
    lastMessage: handWinner === null
      ? `No team met the hand target. Team tens: ${capturedTensByTeam.join('–')}.`
      : `Team ${handWinner + 1} wins the hand${kotsAwarded ? ' and earns a Kot' : ''}. Team tens: ${capturedTensByTeam.join('–')}.`,
  };
}

function completeTrick(state: DehlaPakadState, trick: PlayedCard[], trump: Suit | null): DehlaPakadState {
  const ledSuit = trick[0]!.card.suit;
  const winnerIndex = trickWinnerIndex(trick, ledSuit, trump);
  const winner = trick[winnerIndex]!.player;
  const team = teamOf(winner);
  const tricksTaken = [...state.tricksTaken];
  tricksTaken[winner] += 1;
  const tricksPlayed = state.tricksPlayed + 1;
  const trickHistory = [...state.trickHistory, trick];
  let centerPile = [...state.centerPile, ...trick];
  let lastPileWinner: number | null = winner;
  let capturedByPlayer = state.capturedByPlayer.map((cards) => [...cards]);
  let capturedTensByTeam: [number, number] = [...state.capturedTensByTeam];

  if (state.centerPile.length > 0 && state.lastPileWinner === winner) {
    const capture = addCapturedCards(capturedByPlayer, capturedTensByTeam, winner, centerPile);
    capturedByPlayer = capture.capturedByPlayer;
    capturedTensByTeam = capture.capturedTensByTeam;
    centerPile = [];
    lastPileWinner = null;
  }

  const isLastTrick = tricksPlayed === 13;
  if (isLastTrick && centerPile.length > 0) {
    const capture = addCapturedCards(capturedByPlayer, capturedTensByTeam, winner, centerPile);
    capturedByPlayer = capture.capturedByPlayer;
    capturedTensByTeam = capture.capturedTensByTeam;
    centerPile = [];
    lastPileWinner = null;
  }

  let nextTrump = trump;
  let trumpSetBy = state.trumpSetBy;
  let dealPhase = state.dealPhase;
  let hands = state.hands.map((hand) => [...hand]);
  let undealt = [...state.undealt];
  let lastMessage = `${['South', 'West', 'North', 'East'][winner]} wins trick ${tricksPlayed}.`;

  if (dealPhase === 'first-five' && nextTrump === null && tricksPlayed === 5) {
    nextTrump = fallbackTrump(state, state.playedCards);
    trumpSetBy = null;
    const dealt = dealCounterClockwise(undealt, hands, state.dealer, 8);
    hands = dealt.hands;
    undealt = dealt.undealt;
    dealPhase = 'full-hand';
    lastMessage = `No one was void in the first five tricks. ${nextTrump} sets trump; eight more cards are dealt.`;
  } else if (dealPhase === 'first-five' && nextTrump !== null) {
    const dealt = dealCounterClockwise(undealt, hands, state.dealer, 8);
    hands = dealt.hands;
    undealt = dealt.undealt;
    dealPhase = 'full-hand';
    lastMessage = `${nextTrump} is trump. Eight more cards are dealt.`;
  }

  const completed: DehlaPakadState = {
    ...state,
    hands,
    undealt,
    dealPhase,
    trump: nextTrump,
    trumpSetBy,
    trick: [],
    trickHistory,
    tricksPlayed,
    tricksTaken,
    centerPile,
    lastPileWinner,
    capturedByPlayer,
    capturedTensByTeam,
    lastTrickTeam: isLastTrick ? team : state.lastTrickTeam,
    currentPlayer: winner,
    lastMessage,
  };

  if (isLastTrick) {
    return finishHand(completed, capturedByPlayer, capturedTensByTeam, team);
  }
  return completed;
}

function playCard(state: DehlaPakadState, card: Card): DehlaPakadState {
  const player = state.currentPlayer;
  if (!legalMoves(state, player).some((move) => move.type === 'play-card' && sameCard(move.card, card))) return state;
  const ledSuit = state.trick[0]?.card.suit ?? null;
  const isOffSuit = ledSuit !== null && card.suit !== ledSuit;
  const selectsTrump = state.trump === null && isOffSuit;
  const trump = selectsTrump ? card.suit : state.trump;
  const trick = [...state.trick, { player, card }];
  const hands = state.hands.map((hand) => [...hand]);
  const cardIndex = hands[player]!.findIndex((item) => sameCard(item, card));
  hands[player]!.splice(cardIndex, 1);
  const playedCards = [...state.playedCards, card];
  const voidSuits = state.voidSuits.map((suits) => [...suits]);
  if (isOffSuit && ledSuit && !voidSuits[player]!.includes(ledSuit)) voidSuits[player]!.push(ledSuit);
  const nextState: DehlaPakadState = {
    ...state,
    hands,
    trick,
    playedCards,
    voidSuits,
    trump,
    trumpSetBy: selectsTrump ? player : state.trumpSetBy,
    currentPlayer: (player + 3) % 4,
    lastMessage: selectsTrump
      ? `${['South', 'West', 'North', 'East'][player]} is void and sets ${trump} as trump.`
      : `${['South', 'West', 'North', 'East'][player]} played.`,
  };
  return trick.length === 4 ? completeTrick(nextState, trick, trump) : nextState;
}

export function dehlaPakadReducer(
  state: DehlaPakadState,
  action: DehlaPakadAction,
): DehlaPakadState {
  if (state.stage === 'playing' && action.type === 'play-card') return playCard(state, action.card);
  if (state.stage === 'hand-complete' && action.type === 'next-hand') {
    return startHand(
      state.seed + 104729,
      state.difficulty,
      state.dealerAfterHand,
      state.kotTarget,
      state.twoTensWithLastTrick,
      state.handWinsByTeam,
      state.handStreakTeam,
      state.handStreak,
      state.kotsByTeam,
      state.handNumber + 1,
    );
  }
  return state;
}

import { deck32, mulberry32, type Card, type Suit } from '../../core/cards';
import { trickWinnerIndex } from '../../core/trick';
import { estimatePartnershipTrickWin } from '../partnership/monteCarlo';
import {
  legalMoves,
  teamOf,
  twentyNineCardOrder,
  twentyNineCardPoints,
  type PartnershipDifficulty,
  type TwentyNineAction,
  type TwentyNineState,
} from './rules';

const SUITS: Suit[] = ['S', 'H', 'D', 'C'];
const key = (card: Card) => `${card.suit}${card.rank}`;

function randomIndex(length: number, seed: number): number {
  return Math.floor(mulberry32(seed >>> 0)() * Math.max(1, length));
}

function suitBidStrength(hand: readonly Card[], suit: Suit): number {
  const cards = hand.filter((card) => card.suit === suit);
  return cards.reduce((sum, card) => sum + twentyNineCardPoints(card) * 1.4 + twentyNineCardOrder(card) * 0.35, 0) +
    Math.max(0, cards.length - 2) * 1.5;
}

function bidCeiling(state: TwentyNineState, player: number): number | null {
  const hand = state.hands[player]!;
  const points = hand.reduce((sum, card) => sum + twentyNineCardPoints(card), 0);
  const longestSuit = Math.max(...SUITS.map((suit) => hand.filter((card) => card.suit === suit).length));
  const strength = points * 1.35 + Math.max(0, longestSuit - 2) * 1.5;
  if (strength < 2.2) return null;
  return Math.max(16, Math.min(28, 16 + Math.floor(strength * 1.1)));
}

function chooseTrump(state: TwentyNineState, player: number): Suit {
  const hand = state.hands[player]!;
  return [...SUITS].sort((left, right) =>
    suitBidStrength(hand, right) - suitBidStrength(hand, left) ||
    SUITS.indexOf(left) - SUITS.indexOf(right),
  )[0]!;
}

function shouldDouble(state: TwentyNineState, player: number): boolean {
  const hand = state.hands[player]!;
  const points = hand.reduce((sum, card) => sum + twentyNineCardPoints(card), 0);
  const topCards = hand.filter((card) => twentyNineCardOrder(card) >= 6).length;
  const longestSuit = Math.max(...SUITS.map((suit) => hand.filter((card) => card.suit === suit).length));
  return points + topCards * 0.8 + longestSuit * 0.35 >= 6.5;
}

function shouldRedouble(state: TwentyNineState, player: number): boolean {
  const hand = state.hands[player]!;
  const trumpCards = hand.filter((card) => card.suit === state.trump);
  const strength = trumpCards.reduce((sum, card) => sum + twentyNineCardOrder(card), 0) +
    hand.reduce((sum, card) => sum + twentyNineCardPoints(card), 0) * 2;
  return strength >= 15;
}

function trickCurrentlyWonByTeam(state: TwentyNineState, team: number): boolean {
  if (state.trick.length === 0) return false;
  const winner = trickWinnerIndex(
    state.trick,
    state.trick[0]!.card.suit,
    state.trumpRevealed ? state.trump : null,
    twentyNineCardOrder,
    (card) => card.suit,
    twentyNineCardOrder,
  );
  return teamOf(state.trick[winner]!.player) === team;
}

function shouldReveal(state: TwentyNineState, player: number, difficulty: PartnershipDifficulty): boolean {
  if (player === state.bidder) return true;
  const team = teamOf(player);
  const pointsInTrick = state.trick.reduce((sum, play) => sum + twentyNineCardPoints(play.card), 0);
  const trump = state.trump!;
  const strongTrumps = state.hands[player]!.filter(
    (card) => card.suit === trump && twentyNineCardOrder(card) >= 6,
  ).length;
  if (difficulty === 'easy') {
    return mulberry32((state.seed + player * 419 + state.tricksCompleted) >>> 0)() > 0.5;
  }
  return strongTrumps > 0 && (pointsInTrick >= 2 || trickCurrentlyWonByTeam(state, team));
}

function partnerSignalSuit(state: TwentyNineState, player: number): Suit | null {
  const partner = (player + 2) % 4;
  const leads = state.trickHistory
    .filter((trick) => trick[0]?.player === partner)
    .map((trick) => trick[0]!.card);
  const scores = SUITS.map((suit) => ({
    suit,
    score: leads.filter((card) => card.suit === suit).reduce((sum, card) => sum + twentyNineCardOrder(card), 0),
  }));
  return scores.sort((left, right) => right.score - left.score)[0]?.score
    ? scores.sort((left, right) => right.score - left.score)[0]!.suit
    : null;
}

function choosePlayingCard(
  state: TwentyNineState,
  player: number,
  difficulty: PartnershipDifficulty,
  moves: TwentyNineAction[],
): TwentyNineAction | null {
  const cards = moves.flatMap((move) => move.type === 'play-card' ? [move.card] : []);
  if (cards.length === 0) return null;
  const seed = state.seed + state.dealNumber * 811 + state.tricksCompleted * 139 + state.trick.length * 47 + player;
  if (difficulty === 'easy') return { type: 'play-card', card: cards[randomIndex(cards.length, seed)]! };

  const team = teamOf(player);
  const partnerWinning = trickCurrentlyWonByTeam(state, team);
  const pointsAlreadyInTrick = state.trick.reduce((sum, play) => sum + twentyNineCardPoints(play.card), 0);
  const preferredSuit = state.trick.length === 0 ? partnerSignalSuit(state, player) : null;
  const scored = cards.map((card) => {
    const expectedWin = difficulty === 'hard'
      ? estimatePartnershipTrickWin({
          deck: deck32(),
          currentPlayer: player,
          handSizes: state.hands.map((hand) => hand.length),
          ownHand: state.hands[player]!,
          playedCards: state.playedCards,
          voidSuits: state.voidSuits,
          trick: state.trick,
          candidate: card,
          turnDirection: 1,
          trump: state.trumpRevealed ? state.trump : null,
          cardOrder: twentyNineCardOrder,
          seed: seed + twentyNineCardOrder(card) * 31,
          samples: 16,
        })
      : 0;
    const value = difficulty === 'hard'
      ? expectedWin * (1 + pointsAlreadyInTrick * 1.7) -
        twentyNineCardPoints(card) * (partnerWinning ? 0.55 : 0.12) -
        twentyNineCardOrder(card) * 0.035
      : (partnerWinning ? 1.2 : 0) +
        (state.trick.length > 0 ? twentyNineCardPoints(card) * 0.8 : 0) -
        twentyNineCardOrder(card) * 0.1 +
        (preferredSuit === card.suit ? 0.8 : 0);
    return { card, value };
  });
  scored.sort((left, right) => right.value - left.value || key(left.card).localeCompare(key(right.card)));
  return { type: 'play-card', card: scored[0]!.card };
}

export function chooseTwentyNineAction(
  state: TwentyNineState,
  difficulty: PartnershipDifficulty = state.difficulty,
): TwentyNineAction | null {
  const player = state.currentPlayer;
  const legal = legalMoves(state, player);
  if (legal.length === 0) return null;
  const seed = state.seed + state.dealNumber * 577 + player * 29 + state.tricksCompleted * 17;

  if (state.stage === 'auction') {
    if (difficulty === 'easy') return legal[randomIndex(legal.length, seed)]!;
    const ceiling = bidCeiling(state, player);
    const bidMoves = legal.filter((move) => move.type === 'bid');
    const highestValid = bidMoves.filter((move) => move.type === 'bid' && move.amount <= (ceiling ?? 0));
    return highestValid.length > 0 ? highestValid[highestValid.length - 1]! : { type: 'pass' };
  }
  if (state.stage === 'choose-trump') return { type: 'choose-trump', suit: chooseTrump(state, player) };
  if (state.stage === 'double') {
    return difficulty !== 'easy' && shouldDouble(state, player) ? { type: 'double' } : { type: 'continue' };
  }
  if (state.stage === 'redouble') {
    return difficulty !== 'easy' && shouldRedouble(state, player) ? { type: 'redouble' } : { type: 'continue' };
  }
  if (state.stage === 'deal-complete') return { type: 'next-deal' };
  if (state.stage !== 'playing') return null;

  const pair = legal.find((move) => move.type === 'declare-pair' && move.player === player);
  if (pair) return pair;
  const reveal = legal.find((move) => move.type === 'reveal-trump');
  if (reveal && shouldReveal(state, player, difficulty)) return reveal;
  return choosePlayingCard(state, player, difficulty, legal);
}

export function botHasPairDeclaration(state: TwentyNineState, player: number): TwentyNineAction | null {
  return player !== 0
    ? legalMoves(state, player).find((move) => move.type === 'declare-pair' && move.player === player) ?? null
    : null;
}

export function botLegalActions(state: TwentyNineState, player: number): TwentyNineAction[] {
  return legalMoves(state, player);
}

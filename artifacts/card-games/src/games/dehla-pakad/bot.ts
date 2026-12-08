import { full52, mulberry32, type Card, type Suit } from '../../core/cards';
import { trickWinnerIndex } from '../../core/trick';
import { estimatePartnershipTrickWin } from '../partnership/monteCarlo';
import { isTen, legalMoves, type DehlaPakadAction, type DehlaPakadState } from './rules';
import { teamOf, type PartnershipDifficulty } from '../29/rules';

const SUITS: Suit[] = ['S', 'H', 'D', 'C'];
const key = (card: Card) => `${card.suit}${card.rank}`;

function randomIndex(length: number, seed: number): number {
  return Math.floor(mulberry32(seed >>> 0)() * Math.max(1, length));
}

function currentWinner(state: DehlaPakadState, candidate?: Card): number | null {
  if (state.trick.length === 0 && !candidate) return null;
  const plays = candidate
    ? [...state.trick, { player: state.currentPlayer, card: candidate }]
    : state.trick;
  if (plays.length === 0) return null;
  let trump = state.trump;
  if (candidate && trump === null && state.trick.length > 0 && candidate.suit !== state.trick[0]!.card.suit) {
    trump = candidate.suit;
  }
  const winnerIndex = trickWinnerIndex(plays, plays[0]!.card.suit, trump);
  return plays[winnerIndex]!.player;
}

function hasTenInPendingPile(state: DehlaPakadState): boolean {
  return [...state.centerPile.map((play) => play.card), ...state.trick.map((play) => play.card)].some(isTen);
}

function partnerLeadSignal(state: DehlaPakadState, player: number): Suit | null {
  const partner = (player + 2) % 4;
  const leadCards = state.trickHistory
    .filter((trick) => trick[0]?.player === partner)
    .map((trick) => trick[0]!.card);
  const scores = SUITS.map((suit) => ({
    suit,
    score: leadCards.filter((card) => card.suit === suit).reduce((sum, card) => sum + card.rank, 0),
  }));
  const sorted = scores.sort((left, right) => right.score - left.score);
  return sorted[0]!.score > 0 ? sorted[0]!.suit : null;
}

function chooseMediumCard(state: DehlaPakadState, player: number, cards: Card[]): Card {
  const team = teamOf(player);
  const winner = currentWinner(state);
  const partnerIsWinning = winner !== null && winner !== player && teamOf(winner) === team;
  if (partnerIsWinning && (state.trick.length === 3 || state.trick.length === 2)) {
    const ten = cards.find(isTen);
    if (ten) return ten;
  }

  const needsConsecutive = state.lastPileWinner === player && hasTenInPendingPile(state);
  if (needsConsecutive) {
    const winning = cards.filter((card) => currentWinner(state, card) === player);
    if (winning.length > 0) {
      return winning.sort((left, right) => left.rank - right.rank || Number(isTen(left)) - Number(isTen(right)))[0]!;
    }
  }

  const winning = cards.filter((card) => currentWinner(state, card) === player);
  if (winning.length > 0 && state.trick.length > 0) {
    return winning.sort((left, right) =>
      Number(isTen(left)) - Number(isTen(right)) || left.rank - right.rank,
    )[0]!;
  }

  const safeDiscards = cards.filter((card) => !isTen(card));
  if (safeDiscards.length > 0) {
    return safeDiscards.sort((left, right) => left.rank - right.rank || key(left).localeCompare(key(right)))[0]!;
  }
  return cards.sort((left, right) => left.rank - right.rank)[0]!;
}

function chooseHardCard(state: DehlaPakadState, player: number, cards: Card[]): Card {
  const seed = state.seed + state.handNumber * 919 + state.tricksPlayed * 211 + state.trick.length * 37 + player;
  const pileTens = [
    ...state.centerPile.map((play) => play.card),
    ...state.trick.map((play) => play.card),
  ].filter(isTen).length;
  const samePlayerCanCollect = state.lastPileWinner === player && state.centerPile.length > 0;
  const partnerSignal = partnerLeadSignal(state, player);
  const scored = cards.map((card) => {
    const trumpForCandidate = (candidate: Card, ledSuit: Suit | null) =>
      state.trump ?? (ledSuit !== null && candidate.suit !== ledSuit ? candidate.suit : null);
    const probability = estimatePartnershipTrickWin({
      deck: full52(),
      currentPlayer: player,
      handSizes: state.hands.map((hand) => hand.length),
      ownHand: state.hands[player]!,
      playedCards: state.playedCards,
      voidSuits: state.voidSuits,
      trick: state.trick,
      candidate: card,
      turnDirection: -1,
      trump: state.trump,
      trumpForCandidate,
      seed: seed + card.rank * 73,
      samples: 16,
    });
    const partnerWinning = currentWinner(state) !== null &&
      teamOf(currentWinner(state)!) === teamOf(player);
    const signal = state.trick.length === 0 && partnerSignal === card.suit ? 0.3 : 0;
    const protectTen = isTen(card) && !partnerWinning && probability < 0.78 ? 2.2 : 0;
    const value = probability * (1 + pileTens * 1.7 + (samePlayerCanCollect ? 3 : 0)) +
      signal -
      protectTen -
      card.rank * 0.025;
    return { card, value };
  });
  return scored.sort((left, right) => right.value - left.value || key(left.card).localeCompare(key(right.card)))[0]!.card;
}

export function chooseDehlaPakadAction(
  state: DehlaPakadState,
  difficulty: PartnershipDifficulty = state.difficulty,
): DehlaPakadAction | null {
  if (state.stage === 'hand-complete') return { type: 'next-hand' };
  if (state.stage !== 'playing') return null;
  const player = state.currentPlayer;
  const legal = legalMoves(state, player);
  const cards = legal.flatMap((move) => move.type === 'play-card' ? [move.card] : []);
  if (cards.length === 0) return null;
  const seed = state.seed + state.handNumber * 577 + state.tricksPlayed * 101 + state.trick.length * 31 + player;
  const card = difficulty === 'easy'
    ? cards[randomIndex(cards.length, seed)]!
    : difficulty === 'medium'
      ? chooseMediumCard(state, player, cards)
      : chooseHardCard(state, player, cards);
  return { type: 'play-card', card };
}

export function dehlaBotLegalMoves(state: DehlaPakadState, player: number): DehlaPakadAction[] {
  return legalMoves(state, player);
}

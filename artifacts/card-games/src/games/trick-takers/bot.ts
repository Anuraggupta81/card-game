import { deck30, mulberry32, type Card, type Suit } from '../../core/cards';
import { trickWinnerIndex } from '../../core/trick';
import {
  cardPower,
  effectiveSuit,
  legalTrickCards,
  trumpStrength,
  type BotDifficulty,
  type TrickGameAction,
  type TrickGameState,
} from './rules';

function playerCards(state: TrickGameState, player: number): Card[] {
  return state.game === '7-8'
    ? state.stacks[player]!.flatMap((stack) => stack.cards)
    : state.hands[player]!;
}

function suitStrength(cards: readonly Card[], suit: Suit, trump: Suit): number {
  const suitCards = cards.filter((card) => effectiveSuit(card, trump) === suit);
  return suitCards.reduce((score, card) => score + card.rank, 0) + suitCards.length * 2;
}

function wouldWin(state: TrickGameState, card: Card): boolean {
  if (state.trick.length === 0) return false;
  const plays = [...state.trick, { player: state.currentPlayer, card }];
  const ledSuit = effectiveSuit(plays[0]!.card, state.trump);
  const winnerIndex = trickWinnerIndex(
    plays,
    ledSuit,
    state.trump,
    (item) => trumpStrength(item, state.trump),
    (item) => effectiveSuit(item, state.trump),
  );
  return plays[winnerIndex]!.player === state.currentPlayer;
}

function unseenThreatCount(state: TrickGameState, card: Card): number {
  const player = state.currentPlayer;
  const known = new Set([
    ...state.playedCards.map((item) => `${item.suit}${item.rank}`),
    ...playerCards(state, player).map((item) => `${item.suit}${item.rank}`),
  ]);
  const ledSuit = state.trick.length > 0 ? effectiveSuit(state.trick[0]!.card, state.trump) : effectiveSuit(card, state.trump);
  return deck30()
    .filter((item) => !known.has(`${item.suit}${item.rank}`))
    .filter((item) => {
      const suit = effectiveSuit(item, state.trump);
      const sameFollow = suit === ledSuit && item.rank > card.rank;
      const higherTrump = suit === state.trump && cardPower(item, state.trump) > cardPower(card, state.trump);
      return sameFollow || higherTrump;
    }).length;
}

export function chooseTrump(state: TrickGameState, difficulty: BotDifficulty = state.difficulty): Suit {
  const player = state.caller;
  const cards = state.callHands[player]!;
  const random = mulberry32((state.seed + state.roundNumber * 577 + player * 29) >>> 0);
  if (difficulty === 'easy') return (['S', 'H', 'D', 'C'] as Suit[])[Math.floor(random() * 4)]!;
  return (['S', 'H', 'D', 'C'] as Suit[])
    .map((suit) => ({
      suit,
      value: suitStrength(cards, suit, suit) + (cards.filter((card) => card.rank === 7).length * 5),
    }))
    .sort((left, right) => right.value - left.value || (difficulty === 'hard' ? left.suit.localeCompare(right.suit) : 0))[0]!.suit;
}

export function chooseTrickAction(
  state: TrickGameState,
  difficulty: BotDifficulty = state.difficulty,
): TrickGameAction | null {
  if (state.stage === 'call-trump') return { type: 'call-trump', suit: chooseTrump(state, difficulty) };
  if (state.stage !== 'playing') return null;
  const player = state.currentPlayer;
  const legal = legalTrickCards(state, player);
  if (legal.length === 0) return null;
  const random = mulberry32((state.seed + state.tricksCompleted * 1217 + state.trick.length * 97 + player * 31) >>> 0);
  let card: Card;
  if (difficulty === 'easy') {
    card = legal[Math.floor(random() * legal.length)]!;
  } else {
    const winning = legal.filter((candidate) => wouldWin(state, candidate));
    const targetStillNeeded = state.tricksTaken[player]! < state.targets[player]!;
    if (winning.length > 0 && targetStillNeeded) {
      card = [...winning].sort((left, right) => {
        const leftCost = cardPower(left, state.trump) + (left.rank === 7 ? 30 : 0);
        const rightCost = cardPower(right, state.trump) + (right.rank === 7 ? 30 : 0);
        return leftCost - rightCost;
      })[0]!;
    } else if (state.trick.length === 0 && state.trump) {
      const cards = playerCards(state, player);
      const strongSuit = (['S', 'H', 'D', 'C'] as Suit[])
        .map((suit) => ({ suit, score: suitStrength(cards, suit, state.trump!) }))
        .sort((left, right) => right.score - left.score)[0]!.suit;
      const inStrongSuit = legal.filter((item) => effectiveSuit(item, state.trump) === strongSuit);
      card = [...(inStrongSuit.length > 0 ? inStrongSuit : legal)]
        .sort((left, right) => {
          const risk = (candidate: Card) => difficulty === 'hard'
            ? unseenThreatCount(state, candidate) * 2 +
              state.voidSuits.reduce((count, suits, other) =>
                other !== player && suits.includes(effectiveSuit(candidate, state.trump)) ? count + 8 : count,
              0)
            : 0;
          return cardPower(left, state.trump) + risk(left) - cardPower(right, state.trump) - risk(right);
        })[0]!;
    } else {
      const nonSevens = legal.filter((item) => item.rank !== 7);
      const candidates = nonSevens.length > 0 ? nonSevens : legal;
      card = [...candidates].sort((left, right) => {
        const leftCost = cardPower(left, state.trump) + (difficulty === 'hard' ? unseenThreatCount(state, left) * 2 : 0);
        const rightCost = cardPower(right, state.trump) + (difficulty === 'hard' ? unseenThreatCount(state, right) * 2 : 0);
        return leftCost - rightCost;
      })[0]!;
    }
  }

  if (state.game === '7-8') {
    const stackIndex = state.stacks[player]!.findIndex((stack) =>
      stack.revealedTop && stack.cards.length > 0 && stack.cards[stack.cards.length - 1]!.suit === card.suit && stack.cards[stack.cards.length - 1]!.rank === card.rank,
    );
    // A card that is not a stack top is played from the hand.
    return stackIndex < 0 ? { type: 'play-card', card } : { type: 'play-card', card, stackIndex };
  }
  return { type: 'play-card', card };
}

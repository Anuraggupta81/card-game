import type { Card, Suit } from './cards';

export type PlayedCard = {
  player: number;
  card: Card;
};

export type EffectiveSuit = (card: Card) => Suit;
export type CardOrder = (card: Card) => number;

/**
 * Following suit is mandatory when the player has a card in the led suit.
 * The caller decides when a trick is complete and which suit was led.
 */
export function legalPlays(
  hand: readonly Card[],
  ledSuit: Suit | null,
  effectiveSuit: EffectiveSuit = (card) => card.suit,
): Card[] {
  if (ledSuit === null) return [...hand];
  const followingSuit = hand.filter((card) => effectiveSuit(card) === ledSuit);
  return followingSuit.length > 0 ? followingSuit : [...hand];
}

/**
 * Returns the index of the winning play. Trump beats the led suit; the
 * optional order function supplies game-specific strength within trump.
 */
export function trickWinnerIndex(
  plays: readonly PlayedCard[],
  ledSuit: Suit,
  trump: Suit | null,
  trumpOrder: (card: Card) => number = (card) => card.rank,
  effectiveSuit: EffectiveSuit = (card) => card.suit,
  cardOrder: CardOrder = (card) => card.rank,
): number {
  if (plays.length === 0) throw new Error('A trick must contain at least one play.');

  const trumpIndexes =
    trump === null
      ? []
      : plays.flatMap((play, index) => (effectiveSuit(play.card) === trump ? [index] : []));
  const eligibleIndexes =
    trumpIndexes.length > 0
      ? trumpIndexes
      : plays.flatMap((play, index) =>
          effectiveSuit(play.card) === ledSuit ? [index] : [],
        );
  if (eligibleIndexes.length === 0) return 0;

  return eligibleIndexes.reduce((bestIndex, candidateIndex) => {
    const best = plays[bestIndex]!.card;
    const candidate = plays[candidateIndex]!.card;
    const bestPower =
      trump !== null && effectiveSuit(best) === trump ? trumpOrder(best) : cardOrder(best);
    const candidatePower =
      trump !== null && effectiveSuit(candidate) === trump
        ? trumpOrder(candidate)
        : cardOrder(candidate);
    return candidatePower > bestPower ? candidateIndex : bestIndex;
  }, eligibleIndexes[0]!);
}

export function trickWinner(
  plays: readonly PlayedCard[],
  ledSuit: Suit,
  trump: Suit | null,
  trumpOrder?: (card: Card) => number,
  effectiveSuit?: EffectiveSuit,
  cardOrder?: CardOrder,
): PlayedCard {
  return plays[trickWinnerIndex(plays, ledSuit, trump, trumpOrder, effectiveSuit, cardOrder)]!;
}

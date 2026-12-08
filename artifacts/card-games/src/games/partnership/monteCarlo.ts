import { mulberry32, seededShuffle, type Card, type Suit } from '../../core/cards';
import { legalPlays, trickWinnerIndex, type PlayedCard } from '../../core/trick';
import { teamOf } from '../29/rules';

export type SampledTrickOptions = {
  deck: readonly Card[];
  currentPlayer: number;
  handSizes: readonly number[];
  ownHand: readonly Card[];
  playedCards: readonly Card[];
  voidSuits: readonly Suit[][];
  trick: readonly PlayedCard[];
  candidate: Card;
  turnDirection: 1 | -1;
  trump: Suit | null;
  effectiveSuit?: (card: Card, trump: Suit | null) => Suit;
  cardOrder?: (card: Card) => number;
  trumpForCandidate?: (candidate: Card, ledSuit: Suit | null) => Suit | null;
  seed: number;
  samples?: number;
};

function key(card: Card): string {
  return `${card.suit}${card.rank}`;
}

function sampleHands(
  deck: readonly Card[],
  known: ReadonlySet<string>,
  ownHand: readonly Card[],
  handSizes: readonly number[],
  currentPlayer: number,
  voidSuits: readonly Suit[][],
  seed: number,
): Card[][] {
  let pool = seededShuffle(
    deck.filter((card) => !known.has(key(card)) && !ownHand.some((own) => key(own) === key(card))),
    seed,
  );
  const hands = Array.from({ length: handSizes.length }, () => [] as Card[]);
  for (let offset = 1; offset < handSizes.length; offset += 1) {
    const player = (currentPlayer + offset) % handSizes.length;
    const count = handSizes[player] ?? 0;
    const forbidden = new Set(voidSuits[player] ?? []);
    const allowed = pool.filter((card) => !forbidden.has(card.suit));
    const selection = (allowed.length >= count ? allowed : pool).slice(0, count);
    const selected = new Set(selection.map(key));
    hands[player] = selection;
    pool = pool.filter((card) => !selected.has(key(card)));
  }
  return hands;
}

/**
 * Samples unknown hands and the rest of the current trick, returning the
 * estimated chance that the candidate's partnership takes the trick.
 */
export function estimatePartnershipTrickWin(options: SampledTrickOptions): number {
  const {
    deck,
    currentPlayer,
    handSizes,
    ownHand,
    playedCards,
    voidSuits,
    trick,
    candidate,
    turnDirection,
    seed,
  } = options;
  const samples = Math.max(1, options.samples ?? 16);
  const known = new Set(playedCards.map(key));
  let wins = 0;

  for (let sample = 0; sample < samples; sample += 1) {
    const sampledHands = sampleHands(
      deck,
      known,
      ownHand,
      handSizes,
      currentPlayer,
      voidSuits,
      (seed + sample * 104729) >>> 0,
    );
    const plays = [...trick, { player: currentPlayer, card: candidate }];
    const ledSuit = plays[0]?.card.suit ?? null;
    let simulatedTrump = options.trumpForCandidate?.(candidate, ledSuit) ?? options.trump;
    const effectiveSuit = options.effectiveSuit ?? ((card: Card) => card.suit);
    const random = mulberry32((seed + sample * 9176 + 31) >>> 0);
    let nextPlayer = (currentPlayer + turnDirection + 4) % 4;

    while (plays.length < 4) {
      const hand = sampledHands[nextPlayer]!;
      const led = plays[0]?.card ?? null;
      const legal = legalPlays(
        hand,
        led ? effectiveSuit(led, simulatedTrump) : null,
        (card) => effectiveSuit(card, simulatedTrump),
      );
      if (legal.length === 0) break;
      const card = legal[Math.floor(random() * legal.length)]!;
      plays.push({ player: nextPlayer, card });
      sampledHands[nextPlayer] = hand.filter((item) => key(item) !== key(card));
      if (
        simulatedTrump === null &&
        led !== null &&
        card.suit !== led.suit
      ) {
        simulatedTrump = card.suit;
      }
      nextPlayer = (nextPlayer + turnDirection + 4) % 4;
    }

    if (plays.length !== 4 || ledSuit === null) continue;
    const trump = simulatedTrump;
    const winnerIndex = trickWinnerIndex(
      plays,
      effectiveSuit(plays[0]!.card, trump),
      trump,
      options.cardOrder,
      (card) => effectiveSuit(card, trump),
      options.cardOrder,
    );
    const winner = plays[winnerIndex]!.player;
    if (teamOf(winner) === teamOf(currentPlayer)) wins += 1;
  }

  return wins / samples;
}

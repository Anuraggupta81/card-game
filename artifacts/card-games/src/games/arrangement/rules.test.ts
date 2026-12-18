import { describe, expect, it } from '@jest/globals';
import { full52, seededShuffle } from '../../core/cards';
import {
  ARRANGEMENT_SPECS,
  DEFAULT_CATEGORY_ORDER,
  arrangementScore,
  arrangementReducer,
  compareFourCardHands,
  createArrangementGame,
  evaluateFourCardHand,
  randomArrangement,
  scoreArrangements,
  suggestArrangement,
  validateArrangement,
} from './rules';

describe('Patti arrangement rules', () => {
  it('ranks four-card categories and uses rank tie-breakers', () => {
    const fourKind = [
      { suit: 'S' as const, rank: 9 as const },
      { suit: 'H' as const, rank: 9 as const },
      { suit: 'D' as const, rank: 9 as const },
      { suit: 'C' as const, rank: 9 as const },
    ];
    const straightFlush = [
      { suit: 'H' as const, rank: 10 as const },
      { suit: 'H' as const, rank: 11 as const },
      { suit: 'H' as const, rank: 12 as const },
      { suit: 'H' as const, rank: 13 as const },
    ];
    const pair = [
      { suit: 'S' as const, rank: 8 as const },
      { suit: 'H' as const, rank: 8 as const },
      { suit: 'D' as const, rank: 4 as const },
      { suit: 'C' as const, rank: 2 as const },
    ];
    expect(evaluateFourCardHand(fourKind).category).toBe('four-kind');
    expect(evaluateFourCardHand(straightFlush).category).toBe('straight-flush');
    expect(compareFourCardHands(straightFlush, fourKind)).toBe(1);
    expect(compareFourCardHands(pair, [
      { suit: 'S', rank: 7 }, { suit: 'H', rank: 7 }, { suit: 'D', rank: 14 }, { suit: 'C', rank: 2 },
    ])).toBe(1);
    const reversedOrder = [...DEFAULT_CATEGORY_ORDER].reverse();
    expect(compareFourCardHands(pair, fourKind, reversedOrder)).toBe(1);
  });

  it.each(['13-patti', '17-patti'] as const)('returns valid max-score suggestions for %s', (game) => {
    const spec = ARRANGEMENT_SPECS[game];
    const cards = seededShuffle(full52(), 2026).slice(0, spec.cardCount);
    const arrangement = suggestArrangement(cards, spec);
    expect(validateArrangement(cards, arrangement, spec)).toBe(true);
    expect(arrangement.hands.map((hand) => hand.length)).toEqual(spec.handSizes);
    expect(arrangement.discards).toHaveLength(spec.cardCount - spec.handSizes.reduce((sum, size) => sum + size, 0));
    const random = randomArrangement(cards, spec, 91);
    expect(arrangementScore(arrangement)).toBeGreaterThanOrEqual(arrangementScore(random));
  });

  it('rejects missing cards, duplicates, and incorrect hand sizes', () => {
    const spec = ARRANGEMENT_SPECS['13-patti'];
    const cards = full52().slice(0, 13);
    const good = suggestArrangement(cards, spec);
    expect(validateArrangement(cards, good, spec)).toBe(true);
    expect(validateArrangement(cards, { ...good, discards: [good.hands[0]![0]!] }, spec)).toBe(false);
    expect(validateArrangement(cards, { ...good, hands: good.hands.slice(1) }, spec)).toBe(false);
  });

  it('scores tied positions to every tied player and adds a sweep bonus', () => {
    const spec = ARRANGEMENT_SPECS['13-patti'];
    const sameHand = [
      { suit: 'S' as const, rank: 14 as const },
      { suit: 'H' as const, rank: 13 as const },
      { suit: 'D' as const, rank: 12 as const },
    ];
    const weakHand = [
      { suit: 'S' as const, rank: 2 as const },
      { suit: 'H' as const, rank: 4 as const },
      { suit: 'D' as const, rank: 6 as const },
    ];
    const layouts = [
      { hands: [sameHand, sameHand, sameHand, sameHand], discards: [{ suit: 'C' as const, rank: 2 as const }] },
      { hands: [sameHand, weakHand, weakHand, weakHand], discards: [{ suit: 'C' as const, rank: 3 as const }] },
      { hands: [weakHand, weakHand, weakHand, weakHand], discards: [{ suit: 'C' as const, rank: 4 as const }] },
      { hands: [weakHand, weakHand, weakHand, weakHand], discards: [{ suit: 'C' as const, rank: 5 as const }] },
    ];
    expect(scoreArrangements(layouts, spec)).toEqual([4, 1, 0, 0]);
    const cleanSweep = [
      layouts[0]!,
      ...layouts.slice(2),
      { hands: [weakHand, weakHand, weakHand, weakHand], discards: [{ suit: 'C' as const, rank: 6 as const }] },
    ];
    expect(scoreArrangements(cleanSweep, spec)).toEqual([7, 0, 0, 0]);
  });

  it('swaps selected cards and advances through reveal and match rounds', () => {
    const game = createArrangementGame('13-patti', 15, 'medium', 2);
    const original = game.handsByPlayer[0]!;
    const swapped = arrangementReducer(game, { type: 'swap', first: 0, second: 1 });
    expect(swapped.handsByPlayer[0]![0]).toEqual(original[1]);
    const submitted = arrangementReducer(swapped, { type: 'submit' });
    expect(submitted.status).toBe('revealing');
    let revealing = submitted;
    for (let index = 0; index < 4; index += 1) {
      revealing = arrangementReducer(revealing, { type: 'reveal-next' });
    }
    expect(revealing.status).toBe('round-complete');
    const next = arrangementReducer(revealing, { type: 'next-round' });
    expect(next.round).toBe(2);
    let lastReveal = arrangementReducer(next, { type: 'submit' });
    for (let index = 0; index < 4; index += 1) {
      lastReveal = arrangementReducer(lastReveal, { type: 'reveal-next' });
    }
    expect(arrangementReducer(lastReveal, { type: 'next-round' }).status).toBe('complete');
  });

  it('uses a complete suggested layout when the arranging timer expires', () => {
    const game = createArrangementGame('17-patti', 44, 'easy', 1);
    const timedOut = arrangementReducer(game, { type: 'timeout' });
    expect(timedOut.status).toBe('revealing');
    expect(validateArrangement(game.handsByPlayer[0]!, timedOut.layouts[0]!, ARRANGEMENT_SPECS['17-patti'])).toBe(true);
    expect(arrangementScore(timedOut.layouts[0]!)).toBe(
      arrangementScore(suggestArrangement(game.handsByPlayer[0]!, ARRANGEMENT_SPECS['17-patti'])),
    );
  });

  it('runs 500 bot-vs-bot rounds for each game without invalid layouts', () => {
    for (const game of ['13-patti', '17-patti'] as const) {
      const spec = ARRANGEMENT_SPECS[game];
      for (let round = 0; round < 500; round += 1) {
        const deck = seededShuffle(full52(), round + 1);
        const cardsByPlayer = Array.from({ length: spec.playerCount }, (_, index) =>
          deck.slice(index * spec.cardCount, (index + 1) * spec.cardCount));
        const layouts = cardsByPlayer.map((cards, player) =>
          randomArrangement(cards, spec, round * 17 + player));
        layouts.forEach((layout, index) =>
          expect(validateArrangement(cardsByPlayer[index]!, layout, spec)).toBe(true));
        expect(scoreArrangements(layouts, spec)).toHaveLength(spec.playerCount);
      }
    }
  });
});

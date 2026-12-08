import { describe, expect, it } from '@jest/globals';
import { compareTeenPattiHands, evaluateTeenPatti } from './teenpatti';
import type { Card } from './cards';

const hand = (...cards: Card[]) => cards;

describe('Teen Patti hand evaluator', () => {
  it('orders Trail above Pure Sequence, Sequence, Color, Pair and High Card', () => {
    const trail = hand({ suit: 'S', rank: 9 }, { suit: 'H', rank: 9 }, { suit: 'D', rank: 9 });
    const pureSequence = hand({ suit: 'S', rank: 12 }, { suit: 'S', rank: 13 }, { suit: 'S', rank: 14 });
    const sequence = hand({ suit: 'S', rank: 4 }, { suit: 'H', rank: 5 }, { suit: 'D', rank: 6 });
    const color = hand({ suit: 'H', rank: 2 }, { suit: 'H', rank: 8 }, { suit: 'H', rank: 12 });
    const pair = hand({ suit: 'S', rank: 7 }, { suit: 'H', rank: 7 }, { suit: 'D', rank: 4 });
    const high = hand({ suit: 'S', rank: 3 }, { suit: 'H', rank: 8 }, { suit: 'D', rank: 14 });
    expect(evaluateTeenPatti(trail).category).toBe('trail');
    expect(evaluateTeenPatti(pureSequence).category).toBe('pure-sequence');
    expect(evaluateTeenPatti(sequence).category).toBe('sequence');
    expect(evaluateTeenPatti(color).category).toBe('color');
    expect(evaluateTeenPatti(pair).category).toBe('pair');
    expect(evaluateTeenPatti(high).category).toBe('high-card');
    expect(compareTeenPattiHands(trail, pureSequence)).toBe(1);
  });

  it('compares tied categories by their rank tie-breakers', () => {
    const pairOfTens = hand({ suit: 'S', rank: 10 }, { suit: 'H', rank: 10 }, { suit: 'C', rank: 2 });
    const pairOfNines = hand({ suit: 'S', rank: 9 }, { suit: 'H', rank: 9 }, { suit: 'C', rank: 14 });
    expect(compareTeenPattiHands(pairOfTens, pairOfNines)).toBe(1);
    expect(compareTeenPattiHands(pairOfTens, pairOfTens)).toBe(0);
  });

  it('treats A-2-3 as the lowest sequence when that house rule is enabled', () => {
    const wheel = hand({ suit: 'S', rank: 14 }, { suit: 'H', rank: 2 }, { suit: 'D', rank: 3 });
    const fourFiveSix = hand({ suit: 'S', rank: 4 }, { suit: 'H', rank: 5 }, { suit: 'D', rank: 6 });
    expect(compareTeenPattiHands(wheel, fourFiveSix, { a23Low: true })).toBe(-1);
    expect(compareTeenPattiHands(wheel, fourFiveSix, { a23Low: false })).toBe(1);
  });

  it('rejects hands that do not contain exactly three cards', () => {
    expect(() => evaluateTeenPatti([])).toThrow('exactly 3 cards');
  });
});

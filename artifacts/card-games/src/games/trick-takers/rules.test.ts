import { describe, expect, it } from '@jest/globals';
import { deck30 } from '../../core/cards';
import { chooseTrickAction } from './bot';
import {
  createTrickGame,
  effectiveSuit,
  legalTrickCards,
  pullExchanges,
  scoreTrickDeal,
  targetOrder,
  trumpStrength,
  trickGameReducer,
} from './rules';

describe('7–8 and 3–2–5 shared rules', () => {
  it('uses a 30-card deck, makes both Sevens trump, and ranks the Sevens first', () => {
    expect(deck30()).toHaveLength(30);
    expect(effectiveSuit({ suit: 'H', rank: 7 }, 'D')).toBe('D');
    expect(effectiveSuit({ suit: 'S', rank: 7 }, 'D')).toBe('D');
    expect(trumpStrength({ suit: 'H', rank: 7 }, 'D')).toBeGreaterThan(trumpStrength({ suit: 'S', rank: 7 }, 'D'));
    expect(trumpStrength({ suit: 'S', rank: 7 }, 'D')).toBeGreaterThan(trumpStrength({ suit: 'D', rank: 14 }, 'D'));
  });

  it('calculates 7–8 tie results at exactly seven and eight tricks', () => {
    expect(scoreTrickDeal('7-8', [7, 8], [7, 8])).toEqual({ scores: [0, 0], winner: null });
    expect(scoreTrickDeal('7-8', [8, 7], [7, 8])).toEqual({ scores: [1, -1], winner: 0 });
  });

  it('rotates 3–2–5 targets and assigns trump to the dealer right', () => {
    expect(targetOrder('3-2-5', 0)).toEqual([2, 5, 3]);
    expect(targetOrder('3-2-5', 1)).toEqual([3, 2, 5]);
    expect(targetOrder('3-2-5', 2)).toEqual([5, 3, 2]);
    expect(targetOrder('7-8', 1)).toEqual([8, 7]);
  });

  it('pairs pulling exchanges using prior over- and under-target counts', () => {
    expect(pullExchanges([9, 6], [7, 8])).toEqual([{ from: 0, to: 1, count: 2 }]);
    expect(pullExchanges([4, 3, 3], [2, 5, 3])).toEqual([{ from: 0, to: 1, count: 2 }]);
    expect(pullExchanges(null, [2, 5, 3])).toEqual([]);
    const pulled = createTrickGame('3-2-5', 42, 'medium', true, 3, 0, [4, 3, 3]);
    expect(pulled.pulls).toEqual([{ from: 0, to: 1, count: 2 }]);
    expect(pulled.callHands.map((hand) => hand.length)).toEqual([5, 5, 5]);
    expect(createTrickGame('3-2-5', 42, 'medium', false, 3, 0, [4, 3, 3]).pulls).toEqual([]);
  });

  it('does not treat the Sevens as trumps in the 3–2–5 base game', () => {
    const state = createTrickGame('3-2-5', 4);
    const playing = trickGameReducer(state, { type: 'call-trump', suit: 'D' });
    // Diamonds are led. The Seven of Spades is not a trump here, so the player must follow with the diamond.
    const forced = {
      ...playing,
      currentPlayer: 1,
      trick: [{ player: 0, card: { suit: 'D' as const, rank: 8 as const } }],
      hands: [
        playing.hands[0]!,
        [
          { suit: 'S' as const, rank: 7 as const },
          { suit: 'D' as const, rank: 9 as const },
          { suit: 'H' as const, rank: 8 as const },
        ],
        playing.hands[2]!,
      ],
    };
    expect(legalTrickCards(forced, 1)).toEqual([{ suit: 'D', rank: 9 }]);
  });

  it('deals five hand cards and five two-card stacks in 7–8, and lets the hand be played', () => {
    let state = createTrickGame('7-8', 12);
    expect(state.callHands.map((hand) => hand.length)).toEqual([5, 5]);
    state = trickGameReducer(state, { type: 'call-trump', suit: 'H' });
    expect(state.hands.map((hand) => hand.length)).toEqual([5, 5]);
    expect(state.stacks.map((playerStacks) => playerStacks.length)).toEqual([5, 5]);
    expect(state.stacks.flat().every((stack) => stack.cards.length === 2 && stack.revealedTop)).toBe(true);

    // Lead from the hand: the hand card leaves the hand and the trick moves on.
    const lead = state.currentPlayer;
    expect(lead).toBe(1);
    const handCard = state.hands[lead]![0]!;
    expect(legalTrickCards(state, lead).some((card) => card.suit === handCard.suit && card.rank === handCard.rank)).toBe(true);
    state = trickGameReducer(state, { type: 'play-card', card: handCard });
    expect(state.hands[lead]).toHaveLength(4);

    // Respond from a stack top: that stack's covered card turns face up when the trick ends.
    const response = legalTrickCards(state, 0).find((card) => state.stacks[0]!.some((stack) => stack.revealedTop && stack.cards.length > 0 && stack.cards[stack.cards.length - 1]!.suit === card.suit && stack.cards[stack.cards.length - 1]!.rank === card.rank));
    expect(response).toBeDefined();
    const responseStack = state.stacks[0]!.findIndex((stack) => stack.revealedTop && stack.cards.length > 0 && stack.cards[stack.cards.length - 1]!.suit === response!.suit && stack.cards[stack.cards.length - 1]!.rank === response!.rank);
    state = trickGameReducer(state, { type: 'play-card', card: response!, stackIndex: responseStack });
    expect(state.tricksCompleted).toBe(1);
    expect(state.stacks[0]![responseStack]!.cards).toHaveLength(1);
    expect(state.stacks[0]![responseStack]!.revealedTop).toBe(true);
  });
  it('follows the counter-clockwise order in 3–2–5', () => {
    let state = createTrickGame('3-2-5', 8, 'easy', false, 2, 0);
    state = trickGameReducer(state, { type: 'call-trump', suit: 'S' });
    expect(state.currentPlayer).toBe(1);
    const first = chooseTrickAction(state)!;
    state = trickGameReducer(state, first);
    expect(state.currentPlayer).toBe(0);
    const second = chooseTrickAction(state)!;
    state = trickGameReducer(state, second);
    expect(state.currentPlayer).toBe(2);
  });

  it.each(['7-8', '3-2-5'] as const)('plays 500 bot-vs-bot deals for %s without illegal moves', (game) => {
    for (let seed = 1; seed <= 500; seed += 1) {
      let state = createTrickGame(game, seed, ['easy', 'medium', 'hard'][seed % 3] as 'easy' | 'medium' | 'hard', false, 1);
      let guard = 0;
      while (state.stage !== 'match-complete' && guard < 100) {
        guard += 1;
        const action = chooseTrickAction(state);
        expect(action).not.toBeNull();
        const next = trickGameReducer(state, action!);
        expect(next).not.toBe(state);
        state = next;
      }
      expect(state.stage).toBe('match-complete');
      expect(state.tricksCompleted).toBe(game === '7-8' ? 15 : 10);
      expect(state.tricksTaken.reduce((sum, tricks) => sum + tricks, 0)).toBe(game === '7-8' ? 15 : 10);
    }
  });
});

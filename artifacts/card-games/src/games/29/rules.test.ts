import { describe, expect, it } from '@jest/globals';
import { deck32, type Card } from '../../core/cards';
import { chooseTwentyNineAction } from './bot';
import {
  createTwentyNineGame,
  legalMoves,
  teamOf,
  twentyNineCardOrder,
  twentyNineCardPoints,
  twentyNineReducer,
  type TwentyNineState,
} from './rules';

function startPlaying(seed = 29): TwentyNineState {
  let state = createTwentyNineGame(seed, 'medium');
  state = twentyNineReducer(state, { type: 'bid', amount: 16 });
  while (state.stage === 'auction') {
    state = twentyNineReducer(state, { type: 'pass' });
  }
  expect(state.stage).toBe('choose-trump');
  state = twentyNineReducer(state, { type: 'choose-trump', suit: 'D' });
  return state;
}

describe('Twenty-Nine rules', () => {
  it('uses the required card order and totals 28 card points', () => {
    expect(deck32()).toHaveLength(32);
    expect(deck32().reduce((sum, card) => sum + twentyNineCardPoints(card), 0)).toBe(28);
    expect([11, 9, 14, 10, 13, 12, 8, 7].map((rank) =>
      twentyNineCardOrder({ suit: 'S', rank: rank as Card['rank'] }),
    )).toEqual([8, 7, 6, 5, 4, 3, 2, 1]);
    expect([11, 9, 14, 10, 13, 12, 8, 7].map((rank) =>
      twentyNineCardPoints({ suit: 'S', rank: rank as Card['rank'] }),
    )).toEqual([3, 2, 1, 1, 0, 0, 0, 0]);
  });

  it('keeps trump hidden until requested and makes the bidder reveal when void', () => {
    const base = startPlaying();
    const forced: TwentyNineState = {
      ...base,
      stage: 'playing',
      bidder: 1,
      trump: 'D',
      trumpRevealed: false,
      firstVoidPlayer: null,
      currentPlayer: 1,
      trick: [
        { player: 0, card: { suit: 'H', rank: 14 } },
        { player: 3, card: { suit: 'H', rank: 8 } },
        { player: 2, card: { suit: 'H', rank: 9 } },
      ],
      hands: [[], [{ suit: 'D', rank: 7 }], [], []],
      playedCards: [
        { suit: 'H', rank: 14 },
        { suit: 'H', rank: 8 },
        { suit: 'H', rank: 9 },
      ],
    };
    expect(legalMoves(forced, 1)).toEqual([{ type: 'reveal-trump' }]);
    const revealed = twentyNineReducer(forced, { type: 'reveal-trump' });
    expect(revealed.trumpRevealed).toBe(true);
    const played = twentyNineReducer(revealed, {
      type: 'play-card',
      card: { suit: 'D', rank: 7 },
    });
    expect(played.tricksTaken[1]).toBe(1);
    expect(played.trumpRevealed).toBe(true);
    expect(played.trickHistory[0]![3]!.card).toEqual({ suit: 'D', rank: 7 });
  });

  it('lets the first non-bidder void player keep trump hidden by playing without a reveal', () => {
    const base = startPlaying();
    const forced: TwentyNineState = {
      ...base,
      stage: 'playing',
      bidder: 1,
      trump: 'D',
      trumpRevealed: false,
      firstVoidPlayer: null,
      currentPlayer: 2,
      trick: [{ player: 1, card: { suit: 'H', rank: 14 } }],
      hands: [[], [], [{ suit: 'D', rank: 7 }], []],
      playedCards: [{ suit: 'H', rank: 14 }],
    };
    expect(legalMoves(forced, 2)).toContainEqual({ type: 'reveal-trump' });
    const played = twentyNineReducer(forced, {
      type: 'play-card',
      card: { suit: 'D', rank: 7 },
    });
    expect(played.firstVoidPlayer).toBe(2);
    expect(played.trumpRevealed).toBe(false);
  });

  it('adjusts Pair targets by four without crossing 16 or 28', () => {
    const base = startPlaying();
    const lower: TwentyNineState = {
      ...base,
      stage: 'playing',
      bidder: 0,
      highestBid: 18,
      trump: 'H',
      pairDeclared: false,
      teamWonAfterReveal: [true, false],
      hands: [
        [{ suit: 'H', rank: 13 }, { suit: 'H', rank: 12 }],
        [], [], [],
      ],
    };
    const lowered = twentyNineReducer(lower, { type: 'declare-pair', player: 0 });
    expect(lowered.highestBid).toBe(16);
    expect(lowered.pairDeclared).toBe(true);

    const upper: TwentyNineState = {
      ...lower,
      bidder: 0,
      highestBid: 27,
      teamWonAfterReveal: [false, true],
      hands: [
        [],
        [{ suit: 'H', rank: 13 }, { suit: 'H', rank: 12 }],
        [], [],
      ],
      pairDeclared: false,
    };
    expect(twentyNineReducer(upper, { type: 'declare-pair', player: 1 }).highestBid).toBe(28);
  });

  it('redeals after everyone passes and tracks the contract team', () => {
    let state = createTwentyNineGame(84);
    const originalSeed = state.seed;
    for (let player = 0; player < 4; player += 1) {
      state = twentyNineReducer(state, { type: 'pass' });
    }
    expect(state.stage).toBe('auction');
    expect(state.seed).toBe(originalSeed + 104729);
    expect(teamOf(0)).toBe(0);
    expect(teamOf(2)).toBe(0);
    expect(teamOf(1)).toBe(1);
    expect(teamOf(3)).toBe(1);
  });

  it('plays 500 bot deals without illegal actions', () => {
    for (let seed = 1; seed <= 500; seed += 1) {
      const difficulty = (['easy', 'medium', 'hard'] as const)[seed % 3]!;
      let state = createTwentyNineGame(seed, difficulty);
      let guard = 0;
      while (state.stage !== 'deal-complete' && state.stage !== 'match-complete' && guard < 250) {
        guard += 1;
        const action = chooseTwentyNineAction(state, difficulty);
        expect(action).not.toBeNull();
        if (action?.type !== 'declare-pair') {
          expect(legalMoves(state)).toContainEqual(action);
        } else {
          expect(legalMoves(state, action.player)).toContainEqual(action);
        }
        const next = twentyNineReducer(state, action!);
        expect(next).not.toBe(state);
        state = next;
      }
      expect(['deal-complete', 'match-complete']).toContain(state.stage);
      expect(state.tricksCompleted).toBe(8);
      expect(state.tricksTaken.reduce((sum, count) => sum + count, 0)).toBe(8);
      expect(state.teamCardPoints[0] + state.teamCardPoints[1]).toBe(29);
    }
  });
});

describe('29 follow-suit and revealed trump', () => {
  function playingState(hand: Card[], trumpRevealed: boolean): TwentyNineState {
    const base = createTwentyNineGame(5);
    return {
      ...base,
      stage: 'playing',
      currentPlayer: 0,
      trump: 'S',
      trumpRevealed,
      trick: [{ player: 1, card: { suit: 'D', rank: 9 } }],
      hands: [hand, [], [], []],
    };
  }
  const playOptions = (state: TwentyNineState) =>
    legalMoves(state, 0).flatMap((move) => (move.type === 'play-card' ? [`${move.card.suit}${move.card.rank}`] : []));

  it('follows the led suit when it can', () => {
    const hand: Card[] = [{ suit: 'D', rank: 7 }, { suit: 'S', rank: 8 }, { suit: 'H', rank: 14 }];
    expect(playOptions(playingState(hand, true))).toEqual(['D7']);
  });

  it('must play trump when void and trump is revealed', () => {
    const hand: Card[] = [{ suit: 'S', rank: 8 }, { suit: 'H', rank: 14 }];
    expect(playOptions(playingState(hand, true))).toEqual(['S8']);
  });

  it('may play any card when void and trump is hidden', () => {
    const hand: Card[] = [{ suit: 'S', rank: 8 }, { suit: 'H', rank: 14 }];
    expect(playOptions(playingState(hand, false)).sort()).toEqual(['H14', 'S8']);
  });
});

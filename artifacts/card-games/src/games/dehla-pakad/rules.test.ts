import { describe, expect, it } from '@jest/globals';
import { full52, type Card } from '../../core/cards';
import { chooseDehlaPakadAction } from './bot';
import {
  createDehlaPakadGame,
  dehlaPakadReducer,
  legalMoves,
  type DehlaPakadState,
} from './rules';

function playTrick(state: DehlaPakadState, cards: Card[]): DehlaPakadState {
  let next = state;
  for (const card of cards) {
    next = dehlaPakadReducer(next, { type: 'play-card', card });
  }
  return next;
}

function simpleLastTrickState(options: Partial<DehlaPakadState> = {}): DehlaPakadState {
  const cards: Card[] = [
    { suit: 'H', rank: 7 },
    { suit: 'H', rank: 8 },
    { suit: 'H', rank: 9 },
    { suit: 'H', rank: 14 },
  ];
  const used = new Set(cards.map((card) => `${card.suit}${card.rank}`));
  const state = createDehlaPakadGame(77, 'easy');
  return {
    ...state,
    stage: 'playing',
    dealPhase: 'full-hand',
    currentPlayer: 3,
    tricksPlayed: 12,
    hands: [
      [{ suit: 'S', rank: 14 }],
      [{ suit: 'S', rank: 9 }],
      [{ suit: 'S', rank: 8 }],
      [{ suit: 'S', rank: 7 }],
    ],
    trick: [],
    centerPile: [
      { player: 2, card: { suit: 'D', rank: 10 } },
      { player: 2, card: { suit: 'C', rank: 8 } },
    ],
    lastPileWinner: 2,
    playedCards: [],
    undealt: full52().filter((card) => !used.has(`${card.suit}${card.rank}`)),
    ...options,
  };
}

describe('Dehla Pakad rules', () => {
  it('deals five cards first and starts to the dealer right counter-clockwise', () => {
    const state = createDehlaPakadGame(123, 'medium', { dealer: 0 });
    expect(state.hands.map((hand) => hand.length)).toEqual([5, 5, 5, 5]);
    expect(state.undealt).toHaveLength(32);
    expect(state.currentPlayer).toBe(3);
  });

  it('sets trump on the first off-suit play and uses it in that same trick', () => {
    const base = createDehlaPakadGame(12, 'easy');
    const forced: DehlaPakadState = {
      ...base,
      currentPlayer: 3,
      hands: [
        [{ suit: 'D', rank: 3 }],
        [{ suit: 'H', rank: 9 }],
        [{ suit: 'D', rank: 2 }],
        [{ suit: 'H', rank: 14 }],
      ],
      trick: [],
      undealt: full52().filter((card) =>
        ![
          'D3', 'H9', 'D2', 'H14',
        ].includes(`${card.suit}${card.rank}`),
      ).slice(0, 32),
    };
    let state = dehlaPakadReducer(forced, { type: 'play-card', card: { suit: 'H', rank: 14 } });
    expect(state.trump).toBeNull();
    state = dehlaPakadReducer(state, { type: 'play-card', card: { suit: 'D', rank: 2 } });
    expect(state.trump).toBe('D');
    state = dehlaPakadReducer(state, { type: 'play-card', card: { suit: 'H', rank: 9 } });
    state = dehlaPakadReducer(state, { type: 'play-card', card: { suit: 'D', rank: 3 } });
    expect(state.tricksPlayed).toBe(1);
    expect(state.tricksTaken[0]).toBe(1);
    expect(state.dealPhase).toBe('full-hand');
    expect(state.hands.map((hand) => hand.length)).toEqual([8, 8, 8, 8]);
  });

  it('selects a seeded trump after five tricks with no off-suit play', () => {
    const base = createDehlaPakadGame(55, 'easy');
    const hands = [
      [{ suit: 'H', rank: 14 }],
      [{ suit: 'H', rank: 13 }],
      [{ suit: 'H', rank: 12 }],
      [{ suit: 'H', rank: 11 }],
    ] as Card[][];
    const played = full52().filter((card) => card.suit !== 'H').slice(0, 16);
    const undealt = full52().filter((card) =>
      !hands.flat().some((held) => held.suit === card.suit && held.rank === card.rank) &&
      !played.some((held) => held.suit === card.suit && held.rank === card.rank),
    ).slice(0, 32);
    let state: DehlaPakadState = {
      ...base,
      currentPlayer: 3,
      tricksPlayed: 4,
      hands,
      playedCards: played,
      undealt,
      dealPhase: 'first-five',
      trump: null,
    };
    state = playTrick(state, [
      { suit: 'H', rank: 11 },
      { suit: 'H', rank: 12 },
      { suit: 'H', rank: 13 },
      { suit: 'H', rank: 14 },
    ]);
    expect(state.tricksPlayed).toBe(5);
    expect(state.trump).not.toBeNull();
    expect(state.trumpSetBy).toBeNull();
    expect(state.dealPhase).toBe('full-hand');
  });

  it('does not collect when a teammate wins the next trick, but the same player can collect on their next win', () => {
    const base = createDehlaPakadGame(5, 'easy');
    const previous: DehlaPakadState = {
      ...base,
      currentPlayer: 3,
      hands: [
        [{ suit: 'H', rank: 14 }],
        [{ suit: 'H', rank: 9 }],
        [{ suit: 'H', rank: 8 }],
        [{ suit: 'H', rank: 7 }],
      ],
      centerPile: [{ player: 2, card: { suit: 'C', rank: 10 } }],
      lastPileWinner: 2,
      undealt: [],
    };
    const teammateWins = playTrick(previous, [
      { suit: 'H', rank: 7 },
      { suit: 'H', rank: 8 },
      { suit: 'H', rank: 9 },
      { suit: 'H', rank: 14 },
    ]);
    expect(teammateWins.currentPlayer).toBe(0);
    expect(teammateWins.centerPile).toHaveLength(5);
    expect(teammateWins.capturedByPlayer.flat()).toHaveLength(0);
    expect(teammateWins.lastPileWinner).toBe(0);

    const samePlayerWins = playTrick({
      ...teammateWins,
      currentPlayer: 0,
      hands: [
        [{ suit: 'S', rank: 14 }],
        [{ suit: 'S', rank: 9 }],
        [{ suit: 'S', rank: 8 }],
        [{ suit: 'S', rank: 7 }],
      ],
    }, [
      { suit: 'S', rank: 14 },
      { suit: 'S', rank: 7 },
      { suit: 'S', rank: 8 },
      { suit: 'S', rank: 9 },
    ]);
    expect(samePlayerWins.centerPile).toHaveLength(0);
    expect(samePlayerWins.capturedByPlayer[0]).toHaveLength(9);
    expect(samePlayerWins.capturedTensByTeam[0]).toBe(1);
  });

  it('gives the final centre pile to the last-trick winner and awards a Kot for all four tens', () => {
    const state = simpleLastTrickState({
      kotTarget: 1,
      capturedByPlayer: [[], [], [], []],
      capturedTensByTeam: [3, 0],
      twoTensWithLastTrick: true,
      centerPile: [
        { player: 2, card: { suit: 'D', rank: 10 } },
        { player: 2, card: { suit: 'C', rank: 8 } },
      ],
      lastPileWinner: 2,
    });
    const complete = playTrick(state, [
      { suit: 'S', rank: 7 },
      { suit: 'S', rank: 8 },
      { suit: 'S', rank: 9 },
      { suit: 'S', rank: 14 },
    ]);
    expect(complete.stage).toBe('match-complete');
    expect(complete.centerPile).toHaveLength(0);
    expect(complete.lastTrickTeam).toBe(0);
    expect(complete.capturedTensByTeam[0]).toBe(4);
    expect(complete.kotsByTeam[0]).toBe(1);
    expect(complete.kotsAwardedThisHand).toBe(1);
    expect(complete.handWinner).toBe(0);
  });

  it('awards a Kot after seven consecutive hands and rotates the dealer only when its team wins', () => {
    const completed = (handStreak: number, handStreakTeam: 0 | 1 | null) => {
      const state = simpleLastTrickState({
        dealer: 0,
        dealerAfterHand: 0,
        handStreak,
        handStreakTeam,
        capturedTensByTeam: [2, 0],
        twoTensWithLastTrick: true,
        centerPile: [
          { player: 2, card: { suit: 'D', rank: 9 } },
          { player: 2, card: { suit: 'C', rank: 8 } },
        ],
      });
      return playTrick(state, [
        { suit: 'S', rank: 7 },
        { suit: 'S', rank: 8 },
        { suit: 'S', rank: 9 },
        { suit: 'S', rank: 14 },
      ]);
    };
    const seventh = completed(6, 0);
    expect(seventh.kotsByTeam[0]).toBe(1);
    expect(seventh.handStreak).toBe(7);
    expect(seventh.dealerAfterHand).toBe(3);

    const nonDealingState = simpleLastTrickState({
      dealer: 0,
      currentPlayer: 3,
      capturedTensByTeam: [0, 2],
      twoTensWithLastTrick: true,
      centerPile: [
        { player: 2, card: { suit: 'D', rank: 9 } },
        { player: 2, card: { suit: 'C', rank: 8 } },
      ],
      hands: [
        [{ suit: 'S', rank: 9 }],
        [{ suit: 'S', rank: 14 }],
        [{ suit: 'S', rank: 8 }],
        [{ suit: 'S', rank: 7 }],
      ],
    });
    const otherTeam = playTrick(nonDealingState, [
      { suit: 'S', rank: 7 },
      { suit: 'S', rank: 8 },
      { suit: 'S', rank: 14 },
      { suit: 'S', rank: 9 },
    ]);
    expect(otherTeam.handWinner).toBe(1);
    expect(otherTeam.dealerAfterHand).toBe(0);
  });

  it('plays 500 bot hands without illegal moves', () => {
    for (let seed = 1; seed <= 500; seed += 1) {
      const difficulty = (['easy', 'medium', 'hard'] as const)[seed % 3]!;
      let state = createDehlaPakadGame(seed, difficulty, { kotTarget: 3 });
      let guard = 0;
      while (state.stage === 'playing' && guard < 60) {
        guard += 1;
        const action = chooseDehlaPakadAction(state, difficulty);
        expect(action).not.toBeNull();
        expect(legalMoves(state)).toContainEqual(action);
        const next = dehlaPakadReducer(state, action!);
        expect(next).not.toBe(state);
        state = next;
      }
      expect(['hand-complete', 'match-complete']).toContain(state.stage);
      expect(state.tricksPlayed).toBe(13);
      expect(state.tricksTaken.reduce((sum, count) => sum + count, 0)).toBe(13);
      expect(state.playedCards).toHaveLength(52);
    }
  });
});

import { describe, expect, it } from '@jest/globals';
import {
  canPlaceOnFoundation,
  canPlaceOnTableau,
  createSolitaireGame,
  legalMoves,
  solitaireReducer,
  type SolitaireState,
} from './rules';

describe('Klondike rules', () => {
  it('deals seven columns and leaves 24 cards in the stock', () => {
    const game = createSolitaireGame(101);
    expect(game.tableau.map((column) => column.length)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(game.tableau.map((column) => column.filter((card) => card.faceUp).length)).toEqual([1, 1, 1, 1, 1, 1, 1]);
    expect(game.stock).toHaveLength(24);
    expect(game.tableau.flat().length + game.stock.length).toBe(52);
  });

  it('allows descending alternating colors and only a King on an empty column', () => {
    expect(canPlaceOnTableau({ suit: 'H', rank: 6 }, { suit: 'S', rank: 7 })).toBe(true);
    expect(canPlaceOnTableau({ suit: 'D', rank: 6 }, { suit: 'H', rank: 7 })).toBe(false);
    expect(canPlaceOnTableau({ suit: 'C', rank: 13 }, null)).toBe(true);
    expect(canPlaceOnTableau({ suit: 'S', rank: 12 }, null)).toBe(false);
  });

  it('builds foundations from Ace upward by suit', () => {
    expect(canPlaceOnFoundation({ suit: 'D', rank: 14 }, [])).toBe(true);
    expect(canPlaceOnFoundation({ suit: 'D', rank: 3 }, [{ suit: 'D', rank: 2 }])).toBe(true);
    expect(canPlaceOnFoundation({ suit: 'H', rank: 3 }, [{ suit: 'D', rank: 2 }])).toBe(false);
  });

  it('draws the configured number of cards and can redeal the waste', () => {
    const threeCard = createSolitaireGame(7, 3);
    const dealt = solitaireReducer(threeCard, { type: 'draw' });
    expect(dealt.stock).toHaveLength(21);
    expect(dealt.waste).toHaveLength(3);
    const recycled = solitaireReducer(
      { ...dealt, stock: [], waste: [{ suit: 'S', rank: 2 }, { suit: 'H', rank: 3 }] },
      { type: 'draw' },
    );
    expect(recycled.stock).toEqual([{ suit: 'H', rank: 3 }, { suit: 'S', rank: 2 }]);
    expect(recycled.waste).toHaveLength(0);
  });

  it('scores waste-to-tableau and foundation moves and allows undo', () => {
    const base = createSolitaireGame(13);
    const state: SolitaireState = {
      ...base,
      stock: [],
      waste: [{ suit: 'H', rank: 7 }],
      tableau: [[{ suit: 'S', rank: 8, faceUp: true }], [], [], [], [], [], []],
    };
    const moved = solitaireReducer(state, {
      type: 'move',
      move: { source: 'waste', destination: { column: 0 }, count: 1 },
    });
    expect(moved.score).toBe(5);
    expect(moved.tableau[0]).toHaveLength(2);
    expect(moved.moves).toBe(1);
    expect(solitaireReducer(moved, { type: 'undo' })).toEqual(state);

    const aceState: SolitaireState = {
      ...state,
      waste: [{ suit: 'D', rank: 14 }],
      tableau: [[], [], [], [], [], [], []],
    };
    const founded = solitaireReducer(aceState, {
      type: 'move',
      move: { source: 'waste', destination: 'foundation', count: 1 },
    });
    expect(founded.score).toBe(10);
    expect(founded.foundations.D).toEqual([{ suit: 'D', rank: 14 }]);
  });

  it('flips an exposed card for five points and includes the move in legal moves', () => {
    const base = createSolitaireGame(19);
    const state: SolitaireState = {
      ...base,
      tableau: [[{ suit: 'S', rank: 8, faceUp: false }], [], [], [], [], [], []],
    };
    expect(legalMoves(state)).toContainEqual({ type: 'flip', column: 0 });
    const flipped = solitaireReducer(state, { type: 'flip', column: 0 });
    expect(flipped.tableau[0]![0]!.faceUp).toBe(true);
    expect(flipped.score).toBe(5);
  });

  it('moves a King to an empty column and increments the move counter', () => {
    const base = createSolitaireGame(23);
    const state: SolitaireState = {
      ...base,
      tableau: [[{ suit: 'S', rank: 13, faceUp: true }], [], [], [], [], [], []],
    };
    const moved = solitaireReducer(state, {
      type: 'move',
      move: { source: { column: 0 }, destination: { column: 1 }, count: 1 },
    });
    expect(moved.tableau[0]).toEqual([]);
    expect(moved.tableau[1]).toEqual([{ suit: 'S', rank: 13, faceUp: true }]);
    expect(moved.moves).toBe(1);
  });

  it('can return a foundation card to a legal tableau column', () => {
    const base = createSolitaireGame(29);
    const state: SolitaireState = {
      ...base,
      tableau: [[{ suit: 'S', rank: 9, faceUp: true }], [], [], [], [], [], []],
      foundations: { S: [], H: [{ suit: 'H', rank: 8 }], D: [], C: [] },
    };
    const moved = solitaireReducer(state, {
      type: 'move',
      move: { source: { foundation: 'H' }, destination: { column: 0 }, count: 1 },
    });
    expect(moved.foundations.H).toEqual([]);
    expect(moved.tableau[0]).toEqual([
      { suit: 'S', rank: 9, faceUp: true },
      { suit: 'H', rank: 8, faceUp: true },
    ]);
    expect(moved.score).toBe(-15);
  });

  it('does not offer a move onto a face-down card', () => {
    const base = createSolitaireGame(31);
    const state: SolitaireState = {
      ...base,
      waste: [{ suit: 'S', rank: 13 }],
      tableau: [[{ suit: 'H', rank: 2, faceUp: false }], [], [], [], [], [], []],
    };
    expect(legalMoves(state)).not.toContainEqual({
      type: 'move',
      move: { source: 'waste', destination: { column: 0 }, count: 1 },
    });
  });

  it('auto-completes the remaining foundations when every card is visible', () => {
    const base = createSolitaireGame(37);
    const foundations = {
      S: Array.from({ length: 12 }, (_, index) => ({ suit: 'S' as const, rank: (index + 2) as 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 })),
      H: Array.from({ length: 12 }, (_, index) => ({ suit: 'H' as const, rank: (index + 2) as 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 })),
      D: Array.from({ length: 12 }, (_, index) => ({ suit: 'D' as const, rank: (index + 2) as 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 })),
      C: Array.from({ length: 12 }, (_, index) => ({ suit: 'C' as const, rank: (index + 2) as 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 })),
    };
    const state: SolitaireState = {
      ...base,
      stock: [],
      waste: [],
      foundations,
      tableau: [
        [{ suit: 'S', rank: 14, faceUp: true }],
        [{ suit: 'H', rank: 14, faceUp: true }],
        [{ suit: 'D', rank: 14, faceUp: true }],
        [{ suit: 'C', rank: 14, faceUp: true }],
        [],
        [],
        [],
      ],
    };
    const completed = solitaireReducer(state, { type: 'auto-complete' });
    expect(completed.status).toBe('won');
    expect(Object.values(completed.foundations).every((pile) => pile.length === 13)).toBe(true);
  });
});

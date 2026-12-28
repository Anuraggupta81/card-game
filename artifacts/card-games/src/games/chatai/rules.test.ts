import { describe, expect, it } from '@jest/globals';
import { chataiReducer, COLS, createChataiGame, legalChataiActions, ROWS, scoreGroups, type ChataiState } from './rules';
import type { Card } from '../../core/cards';

const c = (rank: number, suit: 'S' | 'H' | 'D' | 'C'): Card => ({ rank: rank as Card['rank'], suit });

function emptyState(): ChataiState {
  const base = createChataiGame(7);
  return { ...base, board: base.board.map((row) => row.map(() => null)) };
}

describe('CHATAI rules', () => {
  it('scores a pair of 10 along a row', () => {
    const state = emptyState();
    state.board[0]![0] = c(8, 'S');
    state.board[0]![1] = c(8, 'H');
    state.board[0]![2] = c(3, 'D');
    const result = scoreGroups(state.board, 0, 2);
    expect(result.points).toBe(10);
    expect(result.label).toBe('Pair');
  });

  it('scores a trio of 100 down a column and clears the cells', () => {
    const state = emptyState();
    state.board[0]![3] = c(9, 'S');
    state.board[1]![3] = c(9, 'H');
    state.board[2]![3] = c(9, 'D');
    const result = scoreGroups(state.board, 2, 3);
    expect(result.points).toBe(100);
    expect(result.cells).toHaveLength(3);
  });

  it('accepts Ace-2-3 and Q-K-A as runs, but not K-A-2', () => {
    const low = emptyState();
    low.board[0]![0] = c(14, 'S');
    low.board[0]![1] = c(2, 'H');
    low.board[0]![2] = c(3, 'D');
    expect(scoreGroups(low.board, 0, 2).points).toBe(40);

    const high = emptyState();
    high.board[0]![0] = c(12, 'S');
    high.board[0]![1] = c(13, 'H');
    high.board[0]![2] = c(14, 'D');
    expect(scoreGroups(high.board, 0, 2).points).toBe(40);

    const wrap = emptyState();
    wrap.board[0]![0] = c(13, 'S');
    wrap.board[0]![1] = c(14, 'H');
    wrap.board[0]![2] = c(2, 'D');
    expect(scoreGroups(wrap.board, 0, 2).points).toBe(0);
  });

  it('passes the turn clockwise and refills the hand from the stock', () => {
    const state = createChataiGame(3);
    const played = chataiReducer(state, { type: 'play', player: 0, cardIndex: 0, row: 0, col: 0 });
    // The points show first: the same player is still in turn until the pause ends.
    expect(played.currentPlayer).toBe(0);
    expect(played.pendingAdvance).toBe(true);
    const next = chataiReducer(played, { type: 'advance' });
    expect(next.currentPlayer).toBe(1);
    expect(next.hands[0]).toHaveLength(4);
    expect(next.stock).toHaveLength(state.stock.length - 1);
  });

  it('ends the game when the mat is full', () => {
    const state = emptyState();
    const board: (Card | null)[][] = state.board.map((row) => row.map(() => c(5, 'C') as Card | null));
    const almost = { ...state, board };
    almost.board[4]![7] = null;
    const withCard = { ...almost, hands: [[c(13, 'S')], [], [], []], stock: [] };
    const done = chataiReducer(withCard, { type: 'play', player: 0, cardIndex: 0, row: 4, col: 7 });
    expect(done.status).toBe('over');
  });

  it('starts with four open cards in the centre of the mat', () => {
    const state = createChataiGame(5);
    const filled = state.board.flat().filter((cell) => cell !== null);
    expect(filled).toHaveLength(4);
    expect(state.stock).toHaveLength(52 - 16 - 4);
  });

  it('lists a legal play for every empty cell and card in hand', () => {
    const state = createChataiGame(9);
    // 4 cards are open on the mat, so 36 cells are empty.
    expect(legalChataiActions(state)).toHaveLength(4 * 36);
  });
});

describe('CHATAI diagonal lines', () => {
  it('scores a diagonal line of three', () => {
    const board: (Card | null)[][] = Array.from({ length: ROWS }, () => Array(COLS).fill(null));
    board[0]![0] = { suit: 'S', rank: 2 } as Card;
    board[1]![1] = { suit: 'H', rank: 3 } as Card;
    board[2]![2] = { suit: 'D', rank: 4 } as Card;
    const result = scoreGroups(board, 2, 2);
    expect(result.points).toBeGreaterThan(0);
  });
});

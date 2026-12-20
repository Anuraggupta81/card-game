import { full52, seededShuffle, type Card } from '../../core/cards';
import { evaluateTeenPatti } from '../../core/teenpatti';

/**
 * CHATAI (Teen Patti variant on a card mat).
 * Assumed rules, following the Teen Patti hand values quoted for Chatai apps:
 * - 4 players, 4 cards each. The rest of the 52-card deck is the stock.
 * - The mat is 5 rows by 8 columns. On your turn, play one card from your hand to an empty cell.
 * - Any 3 neighbouring cells in a row or a column that form a Teen Patti hand score that hand:
 *   trio 100, pure run 60, run 40, colour 20, pair 10. Scored cards stay on the mat.
 * - After playing, you draw from the stock to keep 4 cards. Play goes round the table.
 * - The game ends when no cards remain in hands or the stock. The highest score wins.
 */

export const ROWS = 5;
export const COLS = 8;
export const PLAYER_COUNT = 4;
export const HAND_SIZE = 4;

export const HAND_POINTS: Record<string, number> = {
  trail: 100,
  'pure-sequence': 60,
  sequence: 40,
  color: 20,
  pair: 10,
  'high-card': 0,
};

export type ChataiState = {
  board: (Card | null)[][];
  hands: Card[][];
  stock: Card[];
  scores: number[];
  currentPlayer: number;
  status: 'playing' | 'over';
  /** True while the points for the last move are shown, before the turn passes. */
  pendingAdvance: boolean;
  lastMessage: string;
  /** Points won by the last play, for the banner. */
  lastScore: { player: number; points: number; label: string } | null;
  seed: number;
  actionCount: number;
};

export type ChataiAction =
  | { type: 'play'; player: number; cardIndex: number; row: number; col: number }
  /** Ends the pause after a move, so the points can be shown before the next turn. */
  | { type: 'advance' };

/** Four cards are face up in the centre of the mat at the start: a 2x2 block at rows 2-3, columns 4-5. */
export const OPEN_CELLS: [number, number][] = [[2, 3], [2, 4], [3, 3], [3, 4]];

export function createChataiGame(seed = Date.now()): ChataiState {
  const deck = seededShuffle(full52(), seed);
  const hands = Array.from({ length: PLAYER_COUNT }, (_, p) => deck.slice(p * HAND_SIZE, (p + 1) * HAND_SIZE));
  const board: (Card | null)[][] = Array.from({ length: ROWS }, () => Array<Card | null>(COLS).fill(null));
  const opening = deck.slice(PLAYER_COUNT * HAND_SIZE, PLAYER_COUNT * HAND_SIZE + OPEN_CELLS.length);
  OPEN_CELLS.forEach(([row, col], index) => {
    board[row]![col] = opening[index]!;
  });
  return {
    board,
    hands,
    stock: deck.slice(PLAYER_COUNT * HAND_SIZE + OPEN_CELLS.length),
    scores: Array(PLAYER_COUNT).fill(0) as number[],
    currentPlayer: 0,
    status: 'playing',
    pendingAdvance: false,
    lastMessage: 'Your turn. Play a card onto an empty cell.',
    lastScore: null,
    seed,
    actionCount: 0,
  };
}

/** Scores the 3-cell groups formed by a card at (row, col). Returns cells to clear and points. */
export function scoreGroups(board: readonly (readonly (Card | null)[])[], row: number, col: number): { cells: [number, number][]; points: number; label: string } {
  const windows: [number, number][][] = [];
  // Horizontal windows of 3 that include (row, col).
  for (let start = col - 2; start <= col; start += 1) {
    if (start >= 0 && start + 2 < COLS) windows.push([0, 1, 2].map((k) => [row, start + k] as [number, number]));
  }
  // Vertical windows of 3 that include (row, col).
  for (let start = row - 2; start <= row; start += 1) {
    if (start >= 0 && start + 2 < ROWS) windows.push([0, 1, 2].map((k) => [start + k, col] as [number, number]));
  }
  let points = 0;
  let label = '';
  const cleared = new Map<string, [number, number]>();
  for (const cells of windows) {
    const cards = cells.map(([r, c]) => board[r]![c]);
    if (cards.some((card) => card === null)) continue;
    const hand = cards as Card[];
    const value = evaluateTeenPatti(hand);
    const pts = HAND_POINTS[value.category] ?? 0;
    if (pts > 0) {
      points += pts;
      const name = value.category.replaceAll('-', ' ');
      label = label ? `${label} + ${name}` : name.charAt(0).toUpperCase() + name.slice(1);
      cells.forEach(([r, c]) => cleared.set(`${r},${c}`, [r, c]));
    }
  }
  return { cells: [...cleared.values()], points, label };
}

export function legalChataiActions(state: ChataiState, player = state.currentPlayer): ChataiAction[] {
  if (state.status !== 'playing' || state.pendingAdvance || player !== state.currentPlayer) return [];
  const actions: ChataiAction[] = [];
  state.hands[player]!.forEach((_, cardIndex) => {
    for (let row = 0; row < ROWS; row += 1) {
      for (let col = 0; col < COLS; col += 1) {
        if (state.board[row]![col] === null) actions.push({ type: 'play', player, cardIndex, row, col });
      }
    }
  });
  return actions;
}

export function chataiReducer(state: ChataiState, action: ChataiAction): ChataiState {
  if (action.type === 'advance') {
    if (state.status !== 'playing' || !state.pendingAdvance) return state;
    return { ...state, pendingAdvance: false, currentPlayer: (state.currentPlayer + 1) % PLAYER_COUNT };
  }
  if (state.status !== 'playing' || state.pendingAdvance || action.type !== 'play') return state;
  if (action.player !== state.currentPlayer) return state;
  const card = state.hands[action.player]![action.cardIndex];
  if (!card || state.board[action.row]![action.col] !== null) return state;

  const board = state.board.map((row) => [...row]);
  board[action.row]![action.col] = card;
  const hands = state.hands.map((hand) => [...hand]);
  hands[action.player]!.splice(action.cardIndex, 1);

  // Scoring awards points but leaves every card on the mat, so the board only changes when a card is played.
  const { points, label } = scoreGroups(board, action.row, action.col);
  const scores = [...state.scores];
  scores[action.player]! += points;

  // Refill the hand from the stock.
  const stock = [...state.stock];
  if (stock.length > 0) hands[action.player]!.push(stock.shift()!);

  const anyCards = hands.some((hand) => hand.length > 0) || stock.length > 0;
  const emptyCells = board.some((row) => row.some((cell) => cell === null));
  const over = !anyCards || !emptyCells;

  const who = action.player === 0 ? 'You' : `Bot ${action.player}`;
  const message = points > 0
    ? `${who} scored ${label} +${points}.`
    : `${who} played a card.`;
  return {
    ...state,
    board,
    hands,
    stock,
    scores,
    // The mover stays in turn until the points are shown; then the 'advance' action passes the turn.
    currentPlayer: action.player,
    pendingAdvance: !over,
    status: over ? 'over' : 'playing',
    lastMessage: over ? 'Game over.' : message,
    lastScore: points > 0 ? { player: action.player, points, label } : null,
    actionCount: state.actionCount + 1,
  };
}

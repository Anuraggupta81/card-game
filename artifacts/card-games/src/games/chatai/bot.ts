import { legalChataiActions, scoreGroups, type ChataiAction, type ChataiState } from './rules';

type PlayAction = Extract<ChataiAction, { type: 'play' }>;

/** Plays the legal move that scores most; with no score available, plays a central cell. */
export function chooseChataiAction(state: ChataiState): PlayAction | null {
  const actions = legalChataiActions(state) as PlayAction[];
  if (actions.length === 0) return null;
  let best = actions[0]!;
  let bestScore = -1;
  for (const action of actions) {
    const board = state.board.map((row) => [...row]);
    board[action.row]![action.col] = state.hands[action.player]![action.cardIndex]!;
    const { points } = scoreGroups(board, action.row, action.col);
    const centre = 1 - Math.abs(action.col - 3.5) / 4 + (1 - Math.abs(action.row - 2) / 3) * 0.1;
    const value = points + centre * 0.5;
    if (value > bestScore) {
      bestScore = value;
      best = action;
    }
  }
  return best;
}

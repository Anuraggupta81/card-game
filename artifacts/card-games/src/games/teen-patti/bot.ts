import { mulberry32 } from '../../core/cards';
import { evaluateTeenPatti } from '../../core/teenpatti';
import { legalTeenPattiActions, type TeenPattiAction, type TeenPattiState } from './rules';

export function chooseTeenPattiAction(
  state: TeenPattiState,
  player = state.currentPlayer,
): TeenPattiAction | null {
  if (player !== state.currentPlayer) return null;
  const random = mulberry32((state.seed + state.actionCount * 977 + player * 131) >>> 0);
  if (state.status === 'side-show' && state.sideShow?.target === player) {
    const value = evaluateTeenPatti(state.players[player]!.hand, state.rules);
    const accept = state.difficulty === 'easy'
      ? random() >= 0.5
      : value.strength >= 3 || value.tieBreak[0]! >= 10;
    return { type: 'side-show-response', accept };
  }

  const actions = legalTeenPattiActions(state, player);
  if (actions.length === 0) return null;
  if (actions[0]?.type === 'next-round') return actions[0];
  if (state.difficulty === 'easy') return actions[Math.floor(random() * actions.length)]!;

  const hand = state.players[player]!.hand;
  const value = evaluateTeenPatti(hand, state.rules);
  const high = value.strength >= 4 || value.tieBreak[0]! >= 11;
  const show = actions.find((action) => action.type === 'show');
  if (show && (value.strength >= (state.difficulty === 'hard' ? 3 : 4) || value.tieBreak[0]! >= 13)) return show;

  const sideShow = actions.find((action) => action.type === 'side-show-request');
  if (sideShow && value.strength >= 2 && !high) {
    const target = actions
      .filter((action): action is Extract<TeenPattiAction, { type: 'side-show-request' }> => action.type === 'side-show-request')
      .map((action) => ({
        action,
        strength: evaluateTeenPatti(state.players[action.target]!.hand, state.rules).strength,
      }))
      .sort((left, right) => left.strength - right.strength)[0];
    if (target && (state.difficulty === 'hard' || target.strength <= value.strength)) return target.action;
  }

  const pack = actions.find((action) => action.type === 'pack');
  if (pack && value.strength === 1 && !high && (state.difficulty === 'hard' || random() < 0.65)) return pack;
  const play = actions.find((action) => action.type === 'blind' || action.type === 'chaal');
  return play ?? actions[0]!;
}

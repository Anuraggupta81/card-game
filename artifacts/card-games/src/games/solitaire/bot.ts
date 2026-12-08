import type { SolitaireAction, SolitaireState } from './rules';
import { legalMoves } from './rules';

/** A deterministic, conservative hint bot for future automated-play options. */
export function solitaireBot(state: SolitaireState, difficulty: 'easy' | 'medium' | 'hard'): SolitaireAction | null {
  const moves = legalMoves(state).filter((move) => move.type !== 'draw');
  if (moves.length === 0) return null;
  if (difficulty === 'easy') return moves[Math.floor(Math.random() * moves.length)]!;
  const foundation = moves.find(
    (move) => move.type === 'move' && move.move.destination === 'foundation',
  );
  if (foundation) return foundation;
  const flip = moves.find((move) => move.type === 'flip');
  if (flip) return flip;
  return moves[0]!;
}

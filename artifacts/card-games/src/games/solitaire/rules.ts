import {
  full52,
  isRed,
  seededShuffle,
  type Card,
  type Suit,
} from '../../core/cards';

export type FaceCard = Card & { faceUp: boolean };
export type SolitaireStatus = 'playing' | 'won';
export type MoveSource = 'waste' | { column: number } | { foundation: Suit };
export type MoveDestination = 'foundation' | { column: number };
export type SolitaireMove = {
  source: MoveSource;
  destination: MoveDestination;
  count: number;
};
export type Hint = {
  move: SolitaireMove | null;
  message: string;
};

export type GameSnapshot = {
  stock: Card[];
  waste: Card[];
  foundations: Record<Suit, Card[]>;
  tableau: FaceCard[][];
  score: number;
  moves: number;
  elapsedSeconds: number;
  status: SolitaireStatus;
};

export type SolitaireState = GameSnapshot & {
  drawCount: 1 | 3;
  history: GameSnapshot[];
  hint: Hint | null;
};

export type SolitaireAction =
  | { type: 'draw' }
  | { type: 'flip'; column: number }
  | { type: 'move'; move: SolitaireMove }
  | { type: 'undo' }
  | { type: 'tick' }
  | { type: 'hint' }
  | { type: 'auto-complete' };

const EMPTY_FOUNDATIONS = (): Record<Suit, Card[]> => ({
  S: [],
  H: [],
  D: [],
  C: [],
});

export function createSolitaireGame(
  seed: number = Date.now(),
  drawCount: 1 | 3 = 1,
): SolitaireState {
  const deck = seededShuffle(full52(), seed);
  const tableau: FaceCard[][] = [];
  let cursor = 0;
  for (let column = 0; column < 7; column += 1) {
    const cards: FaceCard[] = [];
    for (let row = 0; row <= column; row += 1) {
      const card = deck[cursor++]!;
      cards.push({ ...card, faceUp: row === column });
    }
    tableau.push(cards);
  }
  return {
    stock: deck.slice(cursor),
    waste: [],
    foundations: EMPTY_FOUNDATIONS(),
    tableau,
    drawCount,
    score: 0,
    moves: 0,
    elapsedSeconds: 0,
    status: 'playing',
    history: [],
    hint: null,
  };
}

export function canPlaceOnTableau(moving: Card, target: Card | null): boolean {
  if (target === null) return moving.rank === 13;
  return isRed(moving.suit) !== isRed(target.suit) && moving.rank === target.rank - 1;
}

// Aces are rank 14 in the deck, but on a foundation they come first: A, 2, 3 ... K.
function foundationOrder(rank: number): number {
  return rank === 14 ? 1 : rank;
}

export function canPlaceOnFoundation(card: Card, pile: readonly Card[]): boolean {
  if (pile.length === 0) return card.rank === 14;
  const top = pile[pile.length - 1]!;
  return card.suit === top.suit && foundationOrder(card.rank) === foundationOrder(top.rank) + 1;
}

function snapshot(state: SolitaireState): GameSnapshot {
  return {
    stock: [...state.stock],
    waste: [...state.waste],
    foundations: {
      S: [...state.foundations.S],
      H: [...state.foundations.H],
      D: [...state.foundations.D],
      C: [...state.foundations.C],
    },
    tableau: state.tableau.map((column) => column.map((card) => ({ ...card }))),
    score: state.score,
    moves: state.moves,
    elapsedSeconds: state.elapsedSeconds,
    status: state.status,
  };
}

function beginChange(
  state: SolitaireState,
  patch: Partial<GameSnapshot>,
  scoreDelta = 0,
): SolitaireState {
  return {
    ...state,
    ...patch,
    score: state.score + scoreDelta,
    moves: state.moves + 1,
    history: [...state.history, snapshot(state)].slice(-100),
    hint: null,
  };
}

function cardForSource(state: SolitaireState, source: MoveSource): Card | null {
  if (source === 'waste') return state.waste[state.waste.length - 1] ?? null;
  if ('foundation' in source) {
    return state.foundations[source.foundation][state.foundations[source.foundation].length - 1] ?? null;
  }
  const column = state.tableau[source.column];
  const top = column?.[column.length - 1];
  return top?.faceUp ? top : null;
}

function applyMove(state: SolitaireState, move: SolitaireMove): SolitaireState {
  const sourceCard = cardForSource(state, move.source);
  if (!sourceCard || move.count < 1) return state;
  if (
    typeof move.source === 'object' &&
    'column' in move.source &&
    typeof move.destination === 'object' &&
    move.source.column === move.destination.column
  ) {
    return state;
  }

  const tableau = state.tableau.map((column) => [...column]);
  const waste = [...state.waste];
  const foundations = {
    S: [...state.foundations.S],
    H: [...state.foundations.H],
    D: [...state.foundations.D],
    C: [...state.foundations.C],
  };
  let moved: FaceCard[];
  let sourceWasWaste = false;
  let scoreDelta = 0;

  if (move.source === 'waste') {
    if (move.count !== 1) return state;
    const card = waste[waste.length - 1]!;
    moved = [{ ...card, faceUp: true }];
    waste.pop();
    sourceWasWaste = true;
  } else if ('foundation' in move.source) {
    if (move.count !== 1 || move.destination === 'foundation') return state;
    const card = foundations[move.source.foundation].pop();
    if (!card) return state;
    moved = [{ ...card, faceUp: true }];
    scoreDelta -= 15;
  } else {
    const sourceColumn = tableau[move.source.column];
    if (!sourceColumn || move.count > sourceColumn.length) return state;
    const firstMoved = sourceColumn[sourceColumn.length - move.count]!;
    if (!firstMoved.faceUp) return state;
    moved = sourceColumn.splice(sourceColumn.length - move.count);
    const newlyExposed = sourceColumn[sourceColumn.length - 1];
    if (newlyExposed && !newlyExposed.faceUp) {
      sourceColumn[sourceColumn.length - 1] = { ...newlyExposed, faceUp: true };
      scoreDelta += 5;
    }
  }

  if (move.destination === 'foundation') {
    if (move.count !== 1) return state;
    const card = moved[0]!;
    if (!canPlaceOnFoundation(card, foundations[card.suit])) return state;
    foundations[card.suit].push({ suit: card.suit, rank: card.rank });
    scoreDelta += 10;
  } else {
    const targetColumn = tableau[move.destination.column];
    if (!targetColumn) return state;
    const target = targetColumn[targetColumn.length - 1];
    if (target && !target.faceUp) return state;
    if (!canPlaceOnTableau(moved[0]!, target ?? null)) return state;
    targetColumn.push(...moved.map((card) => ({ ...card, faceUp: true })));
    if (sourceWasWaste) scoreDelta += 5;
  }

  const won = Object.values(foundations).every((pile) => pile.length === 13);
  return beginChange(
    state,
    { tableau, waste, foundations, status: won ? 'won' : 'playing' },
    scoreDelta,
  );
}

export function legalMoves(state: SolitaireState, _player = 'human'): SolitaireAction[] {
  const moves: SolitaireAction[] = [];
  if (state.status === 'won') return moves;
  if (state.stock.length > 0 || state.waste.length > 0) moves.push({ type: 'draw' });

  const wasteTop = state.waste[state.waste.length - 1];
  if (wasteTop) {
    if (canPlaceOnFoundation(wasteTop, state.foundations[wasteTop.suit])) {
      moves.push({
        type: 'move',
        move: { source: 'waste', destination: 'foundation', count: 1 },
      });
    }
    state.tableau.forEach((column, columnIndex) => {
      const top = column[column.length - 1];
      if ((!top || top.faceUp) && canPlaceOnTableau(wasteTop, top ?? null)) {
        moves.push({
          type: 'move',
          move: { source: 'waste', destination: { column: columnIndex }, count: 1 },
        });
      }
    });
  }

  state.tableau.forEach((column, columnIndex) => {
    if (column.length === 0) return;
    const facedownTop = column[column.length - 1];
    if (facedownTop && !facedownTop.faceUp) {
      moves.push({ type: 'flip', column: columnIndex });
      return;
    }
    const runStart = column.findIndex((card) => card.faceUp);
    if (runStart < 0) return;
    for (let start = runStart; start < column.length; start += 1) {
      const moving = column[start]!;
      if (moving.faceUp) {
        if (start === column.length - 1 && canPlaceOnFoundation(moving, state.foundations[moving.suit])) {
          moves.push({
            type: 'move',
            move: { source: { column: columnIndex }, destination: 'foundation', count: 1 },
          });
        }
        state.tableau.forEach((targetColumn, targetIndex) => {
          if (targetIndex === columnIndex) return;
          const target = targetColumn[targetColumn.length - 1];
          if ((!target || target.faceUp) && canPlaceOnTableau(moving, target ?? null)) {
            moves.push({
              type: 'move',
              move: {
                source: { column: columnIndex },
                destination: { column: targetIndex },
                count: column.length - start,
              },
            });
          }
        });
      }
    }
  });
  (['S', 'H', 'D', 'C'] as Suit[]).forEach((suit) => {
    const top = state.foundations[suit][state.foundations[suit].length - 1];
    if (!top) return;
    state.tableau.forEach((column, columnIndex) => {
      const target = column[column.length - 1];
      if ((!target || target.faceUp) && canPlaceOnTableau(top, target ?? null)) {
        moves.push({
          type: 'move',
          move: {
            source: { foundation: suit },
            destination: { column: columnIndex },
            count: 1,
          },
        });
      }
    });
  });
  return moves;
}

export function getHint(state: SolitaireState): Hint {
  const actions = legalMoves(state).filter((action) => action.type !== 'draw');
  const foundationMove = actions.find(
    (action) => action.type === 'move' && action.move.destination === 'foundation',
  );
  if (foundationMove?.type === 'move') {
    return { move: foundationMove.move, message: 'Move a card to a foundation.' };
  }
  const flip = actions.find((action) => action.type === 'flip');
  if (flip?.type === 'flip') {
    return { move: null, message: `Turn over the hidden card in column ${flip.column + 1}.` };
  }
  const tableauMove = actions.find((action) => action.type === 'move');
  return tableauMove?.type === 'move'
    ? { move: tableauMove.move, message: 'Move a descending run to open a hidden card or free a column.' }
    : { move: null, message: 'Draw a card or look for a King to open an empty column.' };
}

function runAutoComplete(state: SolitaireState): SolitaireState {
  if (
    state.stock.length > 0 ||
    state.tableau.some((column) => column.some((card) => !card.faceUp))
  ) {
    return state;
  }
  let current = state;
  let iterations = 0;
  while (iterations < 52 && current.status !== 'won') {
    iterations += 1;
    const move = legalMoves(current).find(
      (action) => action.type === 'move' && action.move.destination === 'foundation',
    );
    if (!move || move.type !== 'move') break;
    current = applyMove(current, move.move);
  }
  return current;
}

export function solitaireReducer(
  state: SolitaireState,
  action: SolitaireAction,
): SolitaireState {
  if (action.type === 'tick') {
    return state.status === 'playing'
      ? { ...state, elapsedSeconds: state.elapsedSeconds + 1 }
      : state;
  }
  if (action.type === 'hint') return { ...state, hint: getHint(state) };
  if (action.type === 'undo') {
    const previous = state.history[state.history.length - 1];
    if (!previous) return state;
    return {
      ...state,
      ...previous,
      elapsedSeconds: state.elapsedSeconds,
      history: state.history.slice(0, -1),
      hint: null,
    };
  }
  if (action.type === 'draw') {
    if (state.status !== 'playing') return state;
    if (state.stock.length === 0) {
      if (state.waste.length === 0) return state;
      const stock = [...state.waste].reverse();
      return beginChange(state, { stock, waste: [] });
    }
    const stock = [...state.stock];
    const waste = [...state.waste];
    for (let index = 0; index < state.drawCount && stock.length > 0; index += 1) {
      waste.push(stock.pop()!);
    }
    return beginChange(state, { stock, waste });
  }
  if (action.type === 'flip') {
    const column = state.tableau[action.column];
    const top = column?.[column.length - 1];
    if (!top || top.faceUp) return state;
    const tableau = state.tableau.map((cards) => [...cards]);
    tableau[action.column]![tableau[action.column]!.length - 1] = {
      ...top,
      faceUp: true,
    };
    return beginChange(state, { tableau }, 5);
  }
  if (action.type === 'move') return applyMove(state, action.move);
  if (action.type === 'auto-complete') return runAutoComplete(state);
  return state;
}

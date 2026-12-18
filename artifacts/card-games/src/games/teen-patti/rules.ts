import { full52, seededShuffle, type Card } from '../../core/cards';
import { compareTeenPattiHands, type TeenPattiRules } from '../../core/teenpatti';

export type TeenPattiAction =
  | { type: 'blind' }
  | { type: 'blind-double' }
  /** Look at your cards without betting. Your turn stays with you, and you are seen from then on. */
  | { type: 'view' }
  | { type: 'chaal' }
  | { type: 'pack' }
  | { type: 'side-show-request'; target: number }
  | { type: 'side-show-response'; accept: boolean }
  | { type: 'show' }
  | { type: 'next-round' };

export type TeenPattiPlayer = {
  name: string;
  hand: Card[];
  active: boolean;
  seen: boolean;
  paid: number;
  /** Blind plays so far this deal. Blind is no longer offered after MAX_BLIND_ROUNDS. */
  blinds: number;
  /** Packed players stay hidden at showdown. */
  packed: boolean;
};

export type TeenPattiState = {
  players: TeenPattiPlayer[];
  currentPlayer: number;
  pot: number;
  /** Amount the previous player put in. Blind matches it; seen pays double it. */
  stake: number;
  /** True when the last move on the board was seen; it changes what a blind player pays. */
  lastWasSeen: boolean;
  status: 'playing' | 'side-show' | 'round-complete' | 'complete';
  sideShow: { requester: number; target: number } | null;
  scores: number[];
  roundScores: number[] | null;
  roundNumber: number;
  roundLimit: number;
  difficulty: 'easy' | 'medium' | 'hard';
  seed: number;
  actionCount: number;
  rules: TeenPattiRules;
  winner: number | null;
  lastMessage: string;
};

const BOOT = 50;
/** Every table seats five players: you and four bots. */
export const PLAYER_COUNT = 5;
/** Largest single stake a round can reach. Seen bets are capped here. */
export const MAX_STAKE = 6000;
/** Most tokens one player can put into a single deal. */
export const MAX_PLAYER_SPEND = 20000;
/** Largest total the shared pot can reach in one deal. */
export const MAX_POT = 60000;
/** Most blind plays one player can make in a deal. */
export const MAX_BLIND_ROUNDS = 4;

/** Blind default: matches a blind board, and is half the board when the board is seen. */
export function blindCost(stake: number, lastWasSeen = false): number {
  return Math.min(lastWasSeen ? stake / 2 : stake, MAX_STAKE);
}

/** Blind double: twice a blind board, or the full board when the board is seen. */
export function blindDoubleCost(stake: number, lastWasSeen = false): number {
  return Math.min(lastWasSeen ? stake : stake * 2, MAX_STAKE);
}

export function seenCost(stake: number): number {
  return Math.min(stake * 2, MAX_STAKE);
}
const MAX_ACTIONS_PER_ROUND = 60;

export function createTeenPattiGame(
  seed = Date.now(),
  opponents = 2,
  difficulty: TeenPattiState['difficulty'] = 'medium',
  roundLimit = 3,
  rules: TeenPattiRules = { a23Low: true },
  roundNumber = 1,
  scores?: number[],
): TeenPattiState {
  // Always five players: the human and four bots.
  const playerCount = PLAYER_COUNT;
  const deck = seededShuffle(full52(), seed);
  const players = Array.from({ length: playerCount }, (_, index) => ({
    name: index === 0 ? 'You' : `Bot ${index}`,
    hand: deck.slice(index * 3, index * 3 + 3),
    active: true,
    seen: false,
    paid: BOOT,
    blinds: 0,
    packed: false,
  }));
  const totalRounds = Math.max(1, Math.min(10, Math.floor(roundLimit)));
  return {
    players,
    currentPlayer: 0,
    pot: playerCount * BOOT,
    stake: BOOT,
    lastWasSeen: false,
    status: 'playing',
    sideShow: null,
    scores: scores ? [...scores] : Array(playerCount).fill(0) as number[],
    roundScores: null,
    roundNumber,
    roundLimit: totalRounds,
    difficulty,
    seed,
    actionCount: 0,
    rules,
    winner: null,
    lastMessage: 'Your turn. Choose blind (match the stake) or seen (double the stake).',
  };
}

export function legalTeenPattiActions(state: TeenPattiState, player = state.currentPlayer): TeenPattiAction[] {
  if (state.status === 'round-complete' && state.roundNumber < state.roundLimit) {
    return player === state.currentPlayer ? [{ type: 'next-round' }] : [];
  }
  if (state.status !== 'playing' || player !== state.currentPlayer) return [];
  const current = state.players[player];
  if (!current?.active) return [];
  const active = state.players.filter((item) => item.active);
  // A bet must fit both the player's deal cap and the pot cap.
  const room = Math.min(MAX_PLAYER_SPEND - current.paid, MAX_POT - state.pot);
  const canBlind = blindCost(state.stake, state.lastWasSeen) <= room;
  const canBlindDouble = blindDoubleCost(state.stake, state.lastWasSeen) <= room;
  const canSee = seenCost(state.stake) <= room;
  const actions: TeenPattiAction[] = [];
  if (!current.seen) actions.push({ type: 'view' });
  const blindOpen = !current.seen && current.blinds < MAX_BLIND_ROUNDS;
  if (blindOpen && canBlind) actions.push({ type: 'blind' });
  // Stay blind but double the previous stake.
  if (blindOpen && canBlindDouble) actions.push({ type: 'blind-double' });
  if (canSee) actions.push({ type: 'chaal' });
  actions.push({ type: 'pack' });
  if (active.length === 2 && seenCost(state.stake) <= room) actions.push({ type: 'show' });
  if (current.seen && active.length > 2 && seenCost(state.stake) <= room) {
    state.players.forEach((other, index) => {
      if (index !== player && other.active && other.seen) actions.push({ type: 'side-show-request', target: index });
    });
  }
  return actions;
}

/** Best still-active hand, used when a deal ends without a single survivor. */
function showdownWinner(players: readonly TeenPattiPlayer[], rules: TeenPattiRules): number {
  const contenders = players.flatMap((player, index) => (player.active ? [index] : []));
  return contenders.reduce((best, index) =>
    compareTeenPattiHands(players[index]!.hand, players[best]!.hand, rules) > 0 ? index : best,
  contenders[0]!);
}

function nextActive(players: readonly TeenPattiPlayer[], player: number): number {
  for (let offset = 1; offset <= players.length; offset += 1) {
    const candidate = (player + offset) % players.length;
    if (players[candidate]?.active) return candidate;
  }
  return player;
}

function roundDeltas(players: readonly TeenPattiPlayer[], pot: number, winner: number): number[] {
  return players.map((player, index) =>
    index === winner ? pot - player.paid : -player.paid,
  );
}

function completeRound(
  state: TeenPattiState,
  winner: number,
  message: string,
  players = state.players,
  pot = state.pot,
): TeenPattiState {
  const roundScores = roundDeltas(players, pot, winner);
  const scores = state.scores.map((score, index) => score + (roundScores[index] ?? 0));
  const done = state.roundNumber >= state.roundLimit;
  return {
    ...state,
    players: players.map((player, index) => ({ ...player, active: index === winner })),
    currentPlayer: 0,
    winner,
    roundScores,
    scores,
    status: done ? 'complete' : 'round-complete',
    sideShow: null,
    lastMessage: message,
  };
}

function actionIsLegal(state: TeenPattiState, action: TeenPattiAction): boolean {
  return legalTeenPattiActions(state).some((legal) =>
    legal.type === action.type &&
    (legal.type !== 'side-show-request' || (action.type === 'side-show-request' && legal.target === action.target)),
  );
}

export function teenPattiReducer(state: TeenPattiState, action: TeenPattiAction): TeenPattiState {
  if (state.status === 'round-complete' && action.type === 'next-round') {
    return createTeenPattiGame(
      state.seed + state.roundNumber * 7919,
      state.players.length - 1,
      state.difficulty,
      state.roundLimit,
      state.rules,
      state.roundNumber + 1,
      state.scores,
    );
  }
  if (action.type === 'side-show-response' && state.status === 'side-show' && state.sideShow?.target === state.currentPlayer) {
    const { requester, target } = state.sideShow;
    if (!action.accept) {
      return {
        ...state,
        status: 'playing',
        sideShow: null,
        currentPlayer: nextActive(state.players, target),
        lastMessage: `${state.players[target]!.name} declined the side show.`,
        actionCount: state.actionCount + 1,
      };
    }
    const players = state.players.map((player) => ({ ...player }));
    const cost = seenCost(state.stake);
    players[requester]!.paid += cost;
    const pot = state.pot + cost;
    const comparison = compareTeenPattiHands(players[requester]!.hand, players[target]!.hand, state.rules);
    if (comparison < 0) {
      players[requester]!.active = false;
      players[requester]!.packed = true;
    }
    if (comparison > 0) {
      players[target]!.active = false;
      players[target]!.packed = true;
    }
    const activeCount = players.filter((player) => player.active).length;
    if (activeCount === 1) {
      const winner = players.findIndex((player) => player.active);
      return completeRound(
        { ...state, players, pot, actionCount: state.actionCount + 1 },
        winner,
        `${players[winner]!.name} wins after the side show.`,
        players,
        pot,
      );
    }
    return {
      ...state,
      players,
      pot,
      stake: cost,
      lastWasSeen: true,
      status: 'playing',
      sideShow: null,
      currentPlayer: nextActive(players, comparison < 0 ? target : requester),
      actionCount: state.actionCount + 1,
      lastMessage: comparison === 0
        ? 'The hands tied; both players stay in.'
        : `${players[comparison > 0 ? target : requester]!.name} packs after the side show.`,
    };
  }
  if (!actionIsLegal(state, action)) return state;
  if (action.type === 'view') {
    const players = state.players.map((player, index) => (index === state.currentPlayer ? { ...player, seen: true } : player));
    return {
      ...state,
      players,
      actionCount: state.actionCount + 1,
      lastMessage: `${players[state.currentPlayer]!.name} looked at their cards.`,
    };
  }
  const currentIndex = state.currentPlayer;
  const current = state.players[currentIndex]!;
  const players = state.players.map((player) => ({ ...player }));
  let pot = state.pot;
  let nextPlayer = currentIndex;
  let message = state.lastMessage;
  let stake = state.stake;
  let lastWasSeen = state.lastWasSeen;

  if (action.type === 'blind' || action.type === 'blind-double' || action.type === 'chaal') {
    // Blind matches the stake. Seen (or looking at a blind hand) doubles it, and that becomes the new stake.
    const cost = action.type === 'blind'
      ? blindCost(state.stake, state.lastWasSeen)
      : action.type === 'blind-double'
        ? blindDoubleCost(state.stake, state.lastWasSeen)
        : seenCost(state.stake);
    players[currentIndex]!.seen = action.type === 'chaal' || current.seen;
    if (action.type === 'blind' || action.type === 'blind-double') players[currentIndex]!.blinds += 1;
    players[currentIndex]!.paid += cost;
    pot += cost;
    stake = cost;
    lastWasSeen = action.type === 'chaal';
    nextPlayer = nextActive(players, currentIndex);
    message = `${current.name} played ${players[currentIndex]!.seen ? 'seen' : 'blind'}${action.type === 'blind-double' ? ' (doubled)' : ''} for ${cost} tokens.`;
  } else if (action.type === 'pack') {
    players[currentIndex]!.active = false;
    players[currentIndex]!.packed = true;
    const survivors = players.filter((player) => player.active);
    if (survivors.length === 1) {
      const winner = players.findIndex((player) => player.active);
      return completeRound({ ...state, players, pot }, winner, `${players[winner]!.name} wins the pot.`, players, pot);
    }
    nextPlayer = nextActive(players, currentIndex);
    message = `${current.name} packed.`;
  } else if (action.type === 'side-show-request') {
    const cost = seenCost(state.stake);
    players[currentIndex]!.paid += cost;
    pot += cost;
    return {
      ...state,
      players,
      pot,
      stake: cost,
      lastWasSeen: true,
      status: 'side-show',
      sideShow: { requester: currentIndex, target: action.target },
      currentPlayer: action.target,
      actionCount: state.actionCount + 1,
      lastMessage: `${current.name} requested a side show. Accept or decline.`,
    };
  } else if (action.type === 'show') {
    const cost = current.seen ? seenCost(state.stake) : blindCost(state.stake, state.lastWasSeen);
    players[currentIndex]!.paid += cost;
    pot += cost;
    const otherIndex = players.findIndex((player, index) => index !== currentIndex && player.active);
    const comparison = compareTeenPattiHands(
      players[currentIndex]!.hand,
      players[otherIndex]!.hand,
      state.rules,
    );
    const winner = comparison === 0 ? otherIndex : comparison > 0 ? currentIndex : otherIndex;
    return completeRound(
      { ...state, players, pot, actionCount: state.actionCount + 1 },
      winner,
      comparison === 0
        ? `${players[winner]!.name} wins the tied show as the non-requester.`
        : `${players[winner]!.name} wins the show.`,
      players,
      pot,
    );
  }

  const actionCount = state.actionCount + 1;
  const nextState = { ...state, players, pot, stake, lastWasSeen, currentPlayer: nextPlayer, actionCount, lastMessage: message };
  if (players.filter((player) => player.active).length === 1) {
    const winner = players.findIndex((player) => player.active);
    return completeRound(nextState, winner, `${players[winner]!.name} wins the pot.`, players, pot);
  }
  if (pot >= MAX_POT) {
    // Pot limit reached: the deal stops, the active hands are shown, and the best one takes the pot.
    const winner = showdownWinner(players, state.rules);
    return completeRound(nextState, winner, `Pot limit reached. ${players[winner]!.name} wins the pot on hand strength.`, players, pot);
  }
  if (actionCount >= MAX_ACTIONS_PER_ROUND) {
    const winner = showdownWinner(players, state.rules);
    return completeRound(nextState, winner, `${players[winner]!.name} wins on hand strength.`, players, pot);
  }
  return nextState;
}

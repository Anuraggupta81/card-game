import { describe, expect, it } from '@jest/globals';
import { createTeenPattiGame, legalTeenPattiActions, MAX_BLIND_ROUNDS, MAX_PLAYER_SPEND, MAX_POT, MAX_STAKE, teenPattiReducer } from './rules';
import { chooseTeenPattiAction } from './bot';

describe('Teen Patti points-table rules', () => {
  it('always seats five players and collects a 50-token boot from each', () => {
    const game = createTeenPattiGame(101);
    expect(game.players).toHaveLength(5);
    expect(game.players.every((player) => player.hand.length === 3 && player.paid === 50)).toBe(true);
    expect(game.pot).toBe(250);
    expect(game.stake).toBe(50);
    expect(legalTeenPattiActions(game)).toContainEqual({ type: 'blind' });
  });

  it('charges seen chaal twice the stake and awards the net pot', () => {
    const game = createTeenPattiGame(12);
    const seen = teenPattiReducer(game, { type: 'chaal' });
    expect(seen.players[0]!.seen).toBe(true);
    expect(seen.players[0]!.paid).toBe(150);
    expect(seen.pot).toBe(350);
    let packed = seen;
    for (let turn = 0; turn < 4; turn += 1) packed = teenPattiReducer(packed, { type: 'pack' });
    expect(packed.status).toBe('round-complete');
    expect(packed.winner).toBe(0);
    expect(packed.roundScores?.reduce((sum, score) => sum + score, 0)).toBe(0);
  });

  it('offers side shows only to seen players against a seen opponent', () => {
    let game = createTeenPattiGame(13);
    for (let turn = 0; turn < 5; turn += 1) game = teenPattiReducer(game, { type: 'chaal' });
    expect(game.currentPlayer).toBe(0);
    expect(legalTeenPattiActions(game)).toContainEqual({ type: 'side-show-request', target: 1 });
    const requested = teenPattiReducer(game, { type: 'side-show-request', target: 1 });
    expect(requested.status).toBe('side-show');
    expect(requested.pot).toBe(game.pot + game.stake * 2);
  });

  it('blind matches a blind board, and seen doubles it', () => {
    let game = createTeenPattiGame(12);
    game = teenPattiReducer(game, { type: 'blind' });
    expect(game.players[0]!.paid).toBe(100);
    expect(game.stake).toBe(50);
    game = teenPattiReducer(game, { type: 'blind' });
    expect(game.players[1]!.paid).toBe(100);
    game = teenPattiReducer(game, { type: 'chaal' });
    expect(game.players[2]!.paid).toBe(150);
    expect(game.stake).toBe(100);
    expect(game.lastWasSeen).toBe(true);
    // Previous board was seen (100): a blind player pays half of it by default.
    game = teenPattiReducer(game, { type: 'blind' });
    expect(game.players[3]!.paid).toBe(100);
    expect(game.stake).toBe(50);
    game = teenPattiReducer(game, { type: 'chaal' });
    expect(game.players[4]!.paid).toBe(150);
    expect(game.stake).toBe(100);
    // Player 0 is still blind, so blind (default 50) and blind double (full board, 100) are offered.
    const actions = legalTeenPattiActions(game).map((action) => action.type);
    expect(actions).toContain('blind');
    expect(actions).toContain('blind-double');
    game = teenPattiReducer(game, { type: 'chaal' });
    expect(game.players[0]!.paid).toBe(100 + 200);
    expect(game.players[0]!.seen).toBe(true);
  });

  it('blind double on a blind board of 100 costs 200', () => {
    const game = { ...createTeenPattiGame(12), stake: 100, lastWasSeen: false };
    const doubled = teenPattiReducer(game, { type: 'blind-double' });
    expect(doubled.players[0]!.paid).toBe(50 + 200);
    expect(doubled.players[0]!.seen).toBe(false);
    expect(doubled.stake).toBe(200);
  });

  it('after a seen board of 100, blind is 50 and blind double is 100', () => {
    const game = { ...createTeenPattiGame(12), stake: 100, lastWasSeen: true };
    expect(legalTeenPattiActions(game, 0)).toContainEqual({ type: 'blind' });
    const blind = teenPattiReducer(game, { type: 'blind' });
    expect(blind.players[0]!.paid).toBe(50 + 50);
    const doubled = teenPattiReducer(game, { type: 'blind-double' });
    expect(doubled.players[0]!.paid).toBe(50 + 100);
    expect(doubled.players[0]!.seen).toBe(false);
  });

  it('allows at most four blind plays per player in a deal', () => {
    let game = createTeenPattiGame(12);
    for (let turn = 0; turn < MAX_BLIND_ROUNDS; turn += 1) {
      expect(legalTeenPattiActions(game, 0)).toContainEqual({ type: 'blind' });
      game = teenPattiReducer(game, { type: 'blind' });
      game = { ...game, currentPlayer: 0 };
    }
    expect(game.players[0]!.blinds).toBe(MAX_BLIND_ROUNDS);
    const actions = legalTeenPattiActions(game, 0).map((action) => action.type);
    expect(actions).not.toContain('blind');
    expect(actions).toContain('chaal');
    expect(actions).toContain('pack');
  });

  it('caps a single stake at 6000 tokens', () => {
    const game = { ...createTeenPattiGame(12), stake: 3200 };
    const seen = teenPattiReducer(game, { type: 'chaal' });
    expect(seen.stake).toBe(MAX_STAKE);
    expect(seen.players[0]!.paid - game.players[0]!.paid).toBe(MAX_STAKE);
  });

  it('stops a player betting once they reach the 20000 deal cap', () => {
    const base = createTeenPattiGame(12);
    const game = { ...base, stake: 6000, players: base.players.map((player, index) => (index === 0 ? { ...player, paid: 16000 } : player)) };
    // 16000 + 6000 = 22000 would exceed the cap, so neither blind nor seen is offered.
    const actions = legalTeenPattiActions(game, 0).map((action) => action.type);
    expect(actions).not.toContain('chaal');
    expect(actions).not.toContain('blind');
    expect(actions).toContain('pack');
    expect(MAX_PLAYER_SPEND).toBe(20000);
  });

  it('ends the deal and shows the best active hand when the pot reaches 60000', () => {
    const base = createTeenPattiGame(12);
    // A blind of 100 takes the pot exactly to the 60000 limit.
    const game = { ...base, stake: 100, lastWasSeen: false, pot: MAX_POT - 100 };
    const next = teenPattiReducer(game, { type: 'blind' });
    expect(next.pot).toBe(MAX_POT);
    expect(next.status).toBe('round-complete');
    expect(next.lastMessage).toMatch(/Pot limit reached/);
  });

  it('lets a blind player view their cards for free and keeps the turn', () => {
    const game = createTeenPattiGame(12);
    expect(legalTeenPattiActions(game, 0)).toContainEqual({ type: 'view' });
    const viewed = teenPattiReducer(game, { type: 'view' });
    expect(viewed.players[0]!.seen).toBe(true);
    expect(viewed.players[0]!.paid).toBe(50);
    expect(viewed.pot).toBe(game.pot);
    expect(viewed.currentPlayer).toBe(0);
    expect(legalTeenPattiActions(viewed, 0)).not.toContainEqual({ type: 'view' });
    // Once seen, playing chaal costs twice the stake.
    const chaal = teenPattiReducer(viewed, { type: 'chaal' });
    expect(chaal.players[0]!.paid).toBe(150);
  });

  it('stops betting when the pot would pass 60000', () => {
    const base = createTeenPattiGame(12);
    const game = { ...base, stake: 6000, pot: MAX_POT - 1000 };
    const actions = legalTeenPattiActions(game, 0).map((action) => action.type);
    expect(actions).not.toContain('chaal');
    expect(actions).toContain('pack');
  });

  it('keeps tied side-show hands active and awards a tied final show to the defender', () => {
    const game = createTeenPattiGame(17);
    const tied = {
      ...game,
      players: game.players.map((player, index) => ({
        ...player,
        hand: index < 2
          ? [{ suit: 'S' as const, rank: 14 as const }, { suit: 'H' as const, rank: 13 as const }, { suit: 'D' as const, rank: 12 as const }]
          : player.hand,
        seen: true,
      })),
      currentPlayer: 1,
    };
    const challenged = {
      ...tied,
      status: 'side-show' as const,
      sideShow: { requester: 0, target: 1 },
      currentPlayer: 1,
    };
    const response = teenPattiReducer(challenged, { type: 'side-show-response', accept: true });
    expect(response.players[0]!.active).toBe(true);
    expect(response.players[1]!.active).toBe(true);
    expect(response.lastMessage).toMatch(/tied/);

    const final = {
      ...tied,
      players: tied.players.map((player, index) => ({ ...player, active: index < 2 })),
      currentPlayer: 0,
    };
    const shown = teenPattiReducer(final, { type: 'show' });
    expect(shown.winner).toBe(1);
    expect(shown.lastMessage).toMatch(/non-requester/);
  });

  it('returns zero-sum scores and ends on the configured final deal', () => {
    let game = createTeenPattiGame(18, 2, 'medium', 2);
    for (let turn = 0; turn < 4; turn += 1) game = teenPattiReducer(game, { type: 'pack' });
    expect(game.status).toBe('round-complete');
    const next = teenPattiReducer(game, { type: 'next-round' });
    expect(next.roundNumber).toBe(2);
    expect(next.players).toHaveLength(5);
    let complete = next;
    for (let turn = 0; turn < 4; turn += 1) complete = teenPattiReducer(complete, { type: 'pack' });
    expect(complete.status).toBe('complete');
  });

  it('runs 500 bot-only deals without illegal moves or a stalled round', () => {
    for (let seed = 1; seed <= 500; seed += 1) {
      let game = createTeenPattiGame(seed, 4, ['easy', 'medium', 'hard'][seed % 3] as 'easy' | 'medium' | 'hard', 1);
      let guard = 0;
      while (game.status !== 'complete' && guard < 100) {
        guard += 1;
        const action = chooseTeenPattiAction(game);
        expect(action).not.toBeNull();
        const next = teenPattiReducer(game, action!);
        expect(next).not.toBe(game);
        game = next;
      }
      expect(game.status).toBe('complete');
      expect(game.roundScores?.reduce((sum, score) => sum + score, 0)).toBe(0);
    }
  });
});

import { describe, expect, it } from '@jest/globals';
import { createTeenPattiGame, legalTeenPattiActions, MAX_BLIND_ROUNDS, MAX_PLAYER_SPEND, MAX_STAKE, teenPattiReducer } from './rules';
import { chooseTeenPattiAction } from './bot';

describe('Teen Patti points-table rules', () => {
  it('deals three cards to each player and adds a 50-token boot', () => {
    const game = createTeenPattiGame(101, 3);
    expect(game.players).toHaveLength(4);
    expect(game.players.every((player) => player.hand.length === 3 && player.paid === 50)).toBe(true);
    expect(game.pot).toBe(200);
    expect(game.stake).toBe(50);
    expect(legalTeenPattiActions(game)).toContainEqual({ type: 'blind' });
  });

  it('charges seen chaal twice the stake and awards the net pot', () => {
    const game = createTeenPattiGame(12, 2);
    const seen = teenPattiReducer(game, { type: 'chaal' });
    expect(seen.players[0]!.seen).toBe(true);
    expect(seen.players[0]!.paid).toBe(150);
    expect(seen.pot).toBe(250);
    const packed = teenPattiReducer(seen, { type: 'pack' });
    const finalPack = teenPattiReducer(packed, { type: 'pack' });
    expect(finalPack.status).toBe('round-complete');
    expect(finalPack.winner).toBe(0);
    expect(finalPack.roundScores?.reduce((sum, score) => sum + score, 0)).toBe(0);
  });

  it('offers side shows only to seen players against a seen opponent', () => {
    let game = createTeenPattiGame(13, 2);
    game = teenPattiReducer(game, { type: 'chaal' });
    game = teenPattiReducer(game, { type: 'chaal' });
    game = teenPattiReducer(game, { type: 'chaal' });
    expect(legalTeenPattiActions(game)).toContainEqual({ type: 'side-show-request', target: 1 });
    const requested = teenPattiReducer(game, { type: 'side-show-request', target: 1 });
    expect(requested.status).toBe('side-show');
    expect(requested.pot).toBe(game.pot + game.stake * 2);
  });

  it('blind matches the previous stake, and seen doubles it', () => {
    let game = createTeenPattiGame(12, 2);
    game = teenPattiReducer(game, { type: 'blind' });
    expect(game.players[0]!.paid).toBe(100);
    expect(game.stake).toBe(50);
    game = teenPattiReducer(game, { type: 'blind' });
    expect(game.players[1]!.paid).toBe(100);
    game = teenPattiReducer(game, { type: 'chaal' });
    expect(game.players[2]!.paid).toBe(150);
    expect(game.stake).toBe(100);
    // Player 0 is still blind, so they can keep playing blind or see, and seeing doubles the last stake.
    expect(legalTeenPattiActions(game)).toContainEqual({ type: 'blind' });
    game = teenPattiReducer(game, { type: 'chaal' });
    expect(game.players[0]!.paid).toBe(300);
    expect(game.players[0]!.seen).toBe(true);
  });

  it('allows at most four blind plays per player in a deal', () => {
    let game = createTeenPattiGame(12, 2);
    for (let turn = 0; turn < MAX_BLIND_ROUNDS; turn += 1) {
      expect(legalTeenPattiActions(game, 0)).toContainEqual({ type: 'blind' });
      game = teenPattiReducer(game, { type: 'blind' });
      // Everyone else packs so it comes back to player 0 (the deal stays open).
      game = { ...game, currentPlayer: 0 };
    }
    expect(game.players[0]!.blinds).toBe(MAX_BLIND_ROUNDS);
    const actions = legalTeenPattiActions(game, 0).map((action) => action.type);
    expect(actions).not.toContain('blind');
    expect(actions).toContain('chaal');
    expect(actions).toContain('pack');
  });

  it('lets a blind player double the stake and stay blind', () => {
    const game = createTeenPattiGame(12, 2);
    expect(legalTeenPattiActions(game, 0)).toContainEqual({ type: 'blind-double' });
    const doubled = teenPattiReducer(game, { type: 'blind-double' });
    expect(doubled.players[0]!.seen).toBe(false);
    expect(doubled.players[0]!.blinds).toBe(1);
    expect(doubled.players[0]!.paid).toBe(50 + 100);
    expect(doubled.stake).toBe(100);
  });

  it('caps a single stake at 6000 tokens', () => {
    let game = createTeenPattiGame(12, 2);
    game = { ...game, stake: 3200 };
    const seen = teenPattiReducer(game, { type: 'chaal' });
    expect(seen.stake).toBe(MAX_STAKE);
    expect(seen.players[0]!.paid - game.players[0]!.paid).toBe(MAX_STAKE);
  });

  it('stops a player betting once they reach the 40000 deal cap', () => {
    let game = createTeenPattiGame(12, 2);
    game = { ...game, stake: 6000, players: game.players.map((player, index) => (index === 0 ? { ...player, paid: 36000 } : player)) };
    // 36000 + 6000 = 42000 would exceed the cap, so neither blind nor seen is offered.
    const actions = legalTeenPattiActions(game, 0).map((action) => action.type);
    expect(actions).not.toContain('chaal');
    expect(actions).not.toContain('blind');
    expect(actions).toContain('pack');
    expect(36000 + 6000 <= MAX_PLAYER_SPEND).toBe(false);
  });

  it('keeps tied side-show hands active and awards a tied final show to the defender', () => {
    const game = createTeenPattiGame(17, 2);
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
    game = teenPattiReducer(game, { type: 'pack' });
    game = teenPattiReducer(game, { type: 'pack' });
    game = teenPattiReducer(game, { type: 'pack' });
    expect(game.status).toBe('round-complete');
    const next = teenPattiReducer(game, { type: 'next-round' });
    expect(next.roundNumber).toBe(2);
    let complete = teenPattiReducer(next, { type: 'pack' });
    complete = teenPattiReducer(complete, { type: 'pack' });
    complete = teenPattiReducer(complete, { type: 'pack' });
    expect(complete.status).toBe('complete');
  });

  it('runs 500 bot-only deals without illegal moves or a stalled round', () => {
    for (let seed = 1; seed <= 500; seed += 1) {
      let game = createTeenPattiGame(seed, 2 + (seed % 4), ['easy', 'medium', 'hard'][seed % 3] as 'easy' | 'medium' | 'hard', 1);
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

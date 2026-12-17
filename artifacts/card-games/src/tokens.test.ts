import { describe, expect, it } from '@jest/globals';
import { claimForDay, dailyGrant, dayKey, EMPTY_WALLET, DAILY_BASE_TOKENS, type TokenWallet } from './tokenRules';

describe('daily tokens', () => {
  it('gives 50K on the first day', () => {
    const claim = claimForDay(EMPTY_WALLET, '2026-12-01');
    expect(claim.granted).toBe(DAILY_BASE_TOKENS);
    expect(claim.streak).toBe(1);
    expect(claim.balance).toBe(50_000);
  });

  it('doubles on each consecutive day and keeps unspent tokens', () => {
    const day1 = claimForDay(EMPTY_WALLET, '2026-12-01');
    const day2 = claimForDay(day1, '2026-12-02');
    const day3 = claimForDay(day2, '2026-12-03');
    const day4 = claimForDay(day3, '2026-12-04');
    expect([day2.granted, day3.granted, day4.granted]).toEqual([100_000, 200_000, 400_000]);
    expect(day4.balance).toBe(50_000 + 100_000 + 200_000 + 400_000);
  });

  it('resets the streak after a missed day, but keeps the balance', () => {
    const day2 = claimForDay(claimForDay(EMPTY_WALLET, '2026-12-01'), '2026-12-02');
    const day5 = claimForDay(day2, '2026-12-05');
    expect(day5.streak).toBe(1);
    expect(day5.granted).toBe(50_000);
    expect(day5.balance).toBe(150_000 + 50_000);
  });

  it('restarts the cycle at 50K after day 4', () => {
    let wallet: TokenWallet = EMPTY_WALLET;
    const grants: number[] = [];
    for (const day of ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06']) {
      const claim = claimForDay(wallet, day);
      grants.push(claim.granted);
      wallet = claim;
    }
    expect(grants).toEqual([50_000, 100_000, 200_000, 400_000, 50_000, 100_000]);
  });

  it('grants nothing a second time on the same day', () => {
    const day1 = claimForDay(EMPTY_WALLET, '2026-12-01');
    const again = claimForDay(day1, '2026-12-01');
    expect(again.granted).toBe(0);
    expect(again.balance).toBe(day1.balance);
  });

  it('handles month and year boundaries', () => {
    const last = claimForDay(EMPTY_WALLET, '2026-12-31');
    expect(claimForDay(last, '2027-01-01').streak).toBe(2);
  });

  it('uses the local calendar day', () => {
    expect(dayKey(new Date(2026, 0, 9, 23, 59))).toBe('2026-01-09');
    expect(dailyGrant(3)).toBe(200_000);
  });
});

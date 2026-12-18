export const DAILY_BASE_TOKENS = 50_000;

export type TokenWallet = {
  /** Total tokens the player holds, including unspent tokens from earlier days. */
  balance: number;
  /** Local calendar day of the last claim, as YYYY-MM-DD. */
  lastClaimDay: string | null;
  /** Consecutive days claimed, counting the last claim. */
  streak: number;
};

export type DailyClaim = TokenWallet & {
  /** Tokens granted today. Zero when today was already claimed. */
  granted: number;
};

export const EMPTY_WALLET: TokenWallet = { balance: 0, lastClaimDay: null, streak: 0 };

/** Local calendar day as YYYY-MM-DD, so a day starts at local midnight. */
export function dayKey(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

function previousDay(key: string): string {
  const [year, month, day] = key.split('-').map(Number) as [number, number, number];
  return dayKey(new Date(year, month - 1, day - 1));
}

/** Days in one doubling cycle. After day 4 the cycle starts again from 50K. */
export const CYCLE_DAYS = 4;

/** Tokens for a streak day: 50K, 100K, 200K, 400K, then the cycle repeats from 50K. */
export function dailyGrant(streak: number): number {
  return DAILY_BASE_TOKENS * 2 ** ((Math.max(1, streak) - 1) % CYCLE_DAYS);
}

/** Pure rule: returns the wallet after claiming today's tokens. */
export function claimForDay(wallet: TokenWallet, today: string): DailyClaim {
  if (wallet.lastClaimDay === today) return { ...wallet, granted: 0 };
  const streak = wallet.lastClaimDay === previousDay(today) ? wallet.streak + 1 : 1;
  const granted = dailyGrant(streak);
  return {
    balance: wallet.balance + granted,
    lastClaimDay: today,
    streak,
    granted,
  };
}

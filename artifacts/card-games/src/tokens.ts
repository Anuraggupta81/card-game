import AsyncStorage from '@react-native-async-storage/async-storage';
import { claimForDay, dayKey, EMPTY_WALLET, type DailyClaim, type TokenWallet } from './tokenRules';

export * from './tokenRules';

const TOKENS_KEY = '@card-games/tokens';

export async function loadWallet(): Promise<TokenWallet> {
  const value = await AsyncStorage.getItem(TOKENS_KEY);
  return value ? { ...EMPTY_WALLET, ...(JSON.parse(value) as Partial<TokenWallet>) } : EMPTY_WALLET;
}

/** Claims today's tokens once and stores the new balance. */
export async function claimDailyTokens(now: Date = new Date()): Promise<DailyClaim> {
  const claim = claimForDay(await loadWallet(), dayKey(now));
  if (claim.granted > 0) {
    const { granted: _granted, ...wallet } = claim;
    await AsyncStorage.setItem(TOKENS_KEY, JSON.stringify(wallet));
  }
  return claim;
}

import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  APP_STORAGE_KEYS,
  loadGameResume,
  resetAll,
  saveGameResume,
  updateGameStats,
} from './storage';
import {
  PRIVACY_NOTICE,
  PRIVACY_SUMMARY,
  RESET_CONFIRMATION,
  resetGameDataAfterConfirmation,
} from './privacy';
import { STORE_LISTING, getStoreListingLengthChecks } from './seo/storeListing';

declare const __dirname: string;
declare const require: (moduleName: string) => any;

const { readFileSync } = require('fs') as {
  readFileSync: (path: string, encoding: string) => string;
};
const { join } = require('path') as {
  join: (...parts: string[]) => string;
};

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

describe('local-only privacy and storage', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
  });

  it('keeps storage.ts free of secure-storage and networking imports', () => {
    const source = readFileSync(join(__dirname, 'storage.ts'), 'utf8');
    const importedModules = [...source.matchAll(/from\s+['"]([^'"]+)['"]/g)]
      .map((match) => match[1] ?? '')
      .join(' ');

    expect(importedModules).not.toMatch(
      /secure-store|keychain|axios|fetch|graphql|react-query|api-client|sentry|crashlytics|firebase|analytics/i,
    );
  });

  it('resetAll clears every AsyncStorage key, including game resumes', async () => {
    for (const key of APP_STORAGE_KEYS) {
      await AsyncStorage.setItem(
        key,
        key.endsWith('game-resumes') ? '{}' : 'saved',
      );
    }
    await saveGameResume('7-8', { stage: 'playing', tricksCompleted: 4 });
    await AsyncStorage.setItem('@card-games/test-unregistered-key', 'also saved');

    expect(await loadGameResume<{ stage: string }>('7-8')).toEqual({
      stage: 'playing',
      tricksCompleted: 4,
    });

    await resetAll();

    expect(await AsyncStorage.getAllKeys()).toEqual([]);
    expect(await loadGameResume('7-8')).toBeNull();
  });

  it('tracks local best and current win streaks per game', async () => {
    await updateGameStats('29', { played: true, won: true, score: 2 });
    await updateGameStats('29', { played: true, won: true, score: 3 });
    await updateGameStats('29', { played: true, won: false, score: 0 });

    const stats = await updateGameStats('dehla-pakad', { played: true, won: true, score: 1 });
    expect(stats['29']).toMatchObject({ played: 3, won: 2, bestStreak: 2, currentStreak: 0, bestScore: 3 });
    expect(stats['dehla-pakad']).toMatchObject({ played: 1, won: 1, bestStreak: 1, currentStreak: 1 });
  });

  it('does not clear data or navigate when reset is cancelled', async () => {
    const reset = jest.fn(async () => undefined);
    const onComplete = jest.fn();

    await expect(resetGameDataAfterConfirmation(false, reset, onComplete)).resolves.toBe(false);
    expect(reset).not.toHaveBeenCalled();
    expect(onComplete).not.toHaveBeenCalled();
  });

  it('clears data and runs completion only after reset is confirmed', async () => {
    const calls: string[] = [];
    const reset = jest.fn(async () => {
      calls.push('reset');
    });
    const onComplete = jest.fn(() => {
      calls.push('home');
    });

    await expect(resetGameDataAfterConfirmation(true, reset, onComplete)).resolves.toBe(true);
    expect(calls).toEqual(['reset', 'home']);
  });

  it('sets Android Auto Backup off', () => {
    const config = JSON.parse(readFileSync(join(__dirname, '../app.json'), 'utf8')) as {
      expo?: { android?: { allowBackup?: boolean } };
    };

    expect(config.expo?.android?.allowBackup).toBe(false);
  });

  it('keeps privacy copy and store listing explicit and within limits', () => {
    expect(PRIVACY_NOTICE).toBe(
      'Your games and stats are stored only on this phone. No account, no login. Uninstalling the app deletes all game data.',
    );
    expect(PRIVACY_SUMMARY).toBe(
      'The app works offline. No data is collected or uploaded. Play and saved data stay on this device.',
    );
    expect(RESET_CONFIRMATION.confirmLabel).toBe('Reset all game data');
    expect(RESET_CONFIRMATION.cancelLabel).toBe('Cancel');
    expect(STORE_LISTING.shortDescription).toMatch(/offline.*no login/i);
    expect(STORE_LISTING.longDescription).toMatch(/app collects no personal or game data/i);
    expect(STORE_LISTING.longDescription).toMatch(/deleted when you uninstall/i);
    expect(getStoreListingLengthChecks().every((check) => check.passed)).toBe(true);
  });
});

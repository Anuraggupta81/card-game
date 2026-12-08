export const PRIVACY_NOTICE =
  'Your games and stats are stored only on this phone. No account, no login. Uninstalling the app deletes all game data.';

export const PRIVACY_SUMMARY =
  'The app works offline. No data is collected or uploaded. Play and saved data stay on this device.';

export const RESET_CONFIRMATION = {
  title: 'Reset all game data?',
  message: 'This permanently removes saved settings, scores, and unfinished games from this phone.',
  confirmLabel: 'Reset all game data',
  cancelLabel: 'Cancel',
} as const;

export async function resetGameDataAfterConfirmation(
  confirmed: boolean,
  reset: () => Promise<void>,
  onComplete: () => void,
): Promise<boolean> {
  if (!confirmed) return false;
  await reset();
  onComplete();
  return true;
}

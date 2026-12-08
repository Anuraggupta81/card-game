import AsyncStorage from '@react-native-async-storage/async-storage';
import type { SolitaireState } from './games/solitaire/rules';
import type { PattiCategory } from './games/arrangement/rules';

export type AppSettings = {
  soundEnabled: boolean;
  drawCount: 1 | 3;
  cardBack: 'felt' | 'navy' | 'red';
  a23Low: boolean;
  difficulty: 'easy' | 'medium' | 'hard';
  rounds: number;
  teenPattiOpponents: number;
  sweepBonus: number;
  arrangementSeconds: number;
  pattiCategoryOrder: PattiCategory[];
  pulling78: boolean;
  pulling325: boolean;
  doubleRedouble29: boolean;
  lastTrickPoint29: boolean;
  dehlaTwoTensLastTrick: boolean;
  tutorialsSeen: string[];
};

export type GameStats = {
  played: number;
  won: number;
  bestScore: number;
  bestStreak?: number;
  currentStreak?: number;
};

const SETTINGS_KEY = '@card-games/settings';
const STATS_KEY = '@card-games/stats';
const RESUME_KEY = '@card-games/solitaire-resume';
const GAME_RESUMES_KEY = '@card-games/game-resumes';

export const APP_STORAGE_KEYS = [
  SETTINGS_KEY,
  STATS_KEY,
  RESUME_KEY,
  GAME_RESUMES_KEY,
] as const;

export const DEFAULT_SETTINGS: AppSettings = {
  soundEnabled: true,
  drawCount: 1,
  cardBack: 'felt',
  a23Low: true,
  difficulty: 'medium',
  rounds: 3,
  teenPattiOpponents: 2,
  sweepBonus: 3,
  arrangementSeconds: 60,
  pulling78: true,
  pulling325: true,
  doubleRedouble29: false,
  lastTrickPoint29: false,
  dehlaTwoTensLastTrick: false,
  tutorialsSeen: [],
  pattiCategoryOrder: [
    'high-card',
    'pair',
    'two-pair',
    'three-kind',
    'straight',
    'flush',
    'four-kind',
    'straight-flush',
  ],
};

export async function loadSettings(): Promise<AppSettings> {
  const value = await AsyncStorage.getItem(SETTINGS_KEY);
  return value ? { ...DEFAULT_SETTINGS, ...JSON.parse(value) } : DEFAULT_SETTINGS;
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
}

export async function loadStats(): Promise<Record<string, GameStats>> {
  const value = await AsyncStorage.getItem(STATS_KEY);
  return value ? JSON.parse(value) : {};
}

export async function updateGameStats(
  game: string,
  result: { played?: boolean; won?: boolean; score?: number },
): Promise<Record<string, GameStats>> {
  const stats = await loadStats();
  const current = stats[game] ?? { played: 0, won: 0, bestScore: 0 };
  const currentStreak = current.currentStreak ?? 0;
  const nextStreak = result.played
    ? result.won
      ? currentStreak + 1
      : 0
    : currentStreak;
  stats[game] = {
    played: current.played + (result.played ? 1 : 0),
    won: current.won + (result.won ? 1 : 0),
    bestScore: Math.max(current.bestScore, result.score ?? 0),
    bestStreak: Math.max(current.bestStreak ?? 0, nextStreak),
    currentStreak: nextStreak,
  };
  await AsyncStorage.setItem(STATS_KEY, JSON.stringify(stats));
  return stats;
}

export async function loadSolitaireResume(): Promise<SolitaireState | null> {
  const value = await AsyncStorage.getItem(RESUME_KEY);
  return value ? JSON.parse(value) : null;
}

export async function saveSolitaireResume(state: SolitaireState): Promise<void> {
  await AsyncStorage.setItem(RESUME_KEY, JSON.stringify(state));
}

export async function clearSolitaireResume(): Promise<void> {
  await AsyncStorage.removeItem(RESUME_KEY);
}

export async function loadGameResumes(): Promise<Record<string, unknown>> {
  const value = await AsyncStorage.getItem(GAME_RESUMES_KEY);
  return value ? (JSON.parse(value) as Record<string, unknown>) : {};
}

export async function loadGameResume<T>(game: string): Promise<T | null> {
  const resumes = await loadGameResumes();
  return (resumes[game] as T | undefined) ?? null;
}

export async function saveGameResume<T>(game: string, state: T): Promise<void> {
  const resumes = await loadGameResumes();
  resumes[game] = state;
  await AsyncStorage.setItem(GAME_RESUMES_KEY, JSON.stringify(resumes));
}

export async function clearGameResume(game: string): Promise<void> {
  const resumes = await loadGameResumes();
  delete resumes[game];
  if (Object.keys(resumes).length === 0) {
    await AsyncStorage.removeItem(GAME_RESUMES_KEY);
    return;
  }
  await AsyncStorage.setItem(GAME_RESUMES_KEY, JSON.stringify(resumes));
}

export async function markTutorialSeen(game: string): Promise<void> {
  const settings = await loadSettings();
  const tutorialsSeen = settings.tutorialsSeen ?? [];
  if (tutorialsSeen.includes(game)) return;
  await saveSettings({ ...settings, tutorialsSeen: [...tutorialsSeen, game] });
}

export async function hasSeenTutorial(game: string): Promise<boolean> {
  const settings = await loadSettings();
  return (settings.tutorialsSeen ?? []).includes(game);
}

export async function resetAll(): Promise<void> {
  await AsyncStorage.clear();
}

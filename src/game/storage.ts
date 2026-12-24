import { evaluateNewAchievements } from './achievements';
import { PUZZLES } from './puzzles';
import {
  AchievementId,
  Difficulty,
  GameSettings,
  MatchStats,
} from './types';

const SETTINGS_KEY = 'nmm_settings_v2';
const LEGACY_SETTINGS_KEY = 'nmm_settings_v1';
const STATS_KEY = 'nmm_stats_v2';
const LEGACY_STATS_KEY = 'nmm_stats_v1';

export const DEFAULT_SETTINGS: GameSettings = {
  mode: 'ai',
  difficulty: 'medium',
  humanSide: 'W',
  flyingEnabled: true,
  boardVariant: 'classic',
  draw50Enabled: true,
  repetitionDrawEnabled: true,
  showCoordinates: true,
  soundEnabled: true,
  hapticsEnabled: true,
  theme: 'dark',
  boardTheme: 'walnut',
  piecePalette: 'classic',
  pieceShape: 'lathe',
  turnTimerSec: 0,
  playerNames: { W: 'بازیکن اول', B: 'بازیکن دوم' },
};

export const DEFAULT_STATS: MatchStats = {
  wins: 0,
  losses: 0,
  draws: 0,
  currentStreak: 0,
  bestStreak: 0,
  totalMills: 0,
  totalCaptures: 0,
  solvedPuzzleIds: [],
  unlockedAchievements: [],
  byDifficulty: {
    easy: { wins: 0, losses: 0, draws: 0 },
    medium: { wins: 0, losses: 0, draws: 0 },
    hard: { wins: 0, losses: 0, draws: 0 },
    impossible: { wins: 0, losses: 0, draws: 0 },
  },
};

export function loadSettings(): GameSettings {
  try {
    const raw =
      localStorage.getItem(SETTINGS_KEY) ??
      localStorage.getItem(LEGACY_SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<GameSettings>;
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      playerNames: {
        W: parsed.playerNames?.W?.trim() || DEFAULT_SETTINGS.playerNames.W,
        B: parsed.playerNames?.B?.trim() || DEFAULT_SETTINGS.playerNames.B,
      },
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: GameSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors
  }
}

function normalizeStats(parsed: Partial<MatchStats> | null): MatchStats {
  if (!parsed) return DEFAULT_STATS;
  const emptyRec = { wins: 0, losses: 0, draws: 0 };
  return {
    wins: parsed.wins ?? 0,
    losses: parsed.losses ?? 0,
    draws: parsed.draws ?? 0,
    currentStreak: parsed.currentStreak ?? 0,
    bestStreak: parsed.bestStreak ?? 0,
    totalMills: parsed.totalMills ?? 0,
    totalCaptures: parsed.totalCaptures ?? 0,
    solvedPuzzleIds: Array.isArray(parsed.solvedPuzzleIds)
      ? parsed.solvedPuzzleIds
      : [],
    unlockedAchievements: Array.isArray(parsed.unlockedAchievements)
      ? parsed.unlockedAchievements
      : [],
    byDifficulty: {
      easy: { ...(parsed.byDifficulty?.easy ?? emptyRec) },
      medium: { ...(parsed.byDifficulty?.medium ?? emptyRec) },
      hard: { ...(parsed.byDifficulty?.hard ?? emptyRec) },
      impossible: { ...(parsed.byDifficulty?.impossible ?? emptyRec) },
    },
  };
}

export function loadStats(): MatchStats {
  try {
    const raw =
      localStorage.getItem(STATS_KEY) ?? localStorage.getItem(LEGACY_STATS_KEY);
    if (!raw) return DEFAULT_STATS;
    return normalizeStats(JSON.parse(raw) as Partial<MatchStats>);
  } catch {
    return DEFAULT_STATS;
  }
}

function persistStats(stats: MatchStats): void {
  try {
    localStorage.setItem(STATS_KEY, JSON.stringify(stats));
  } catch {
    // Ignore storage quota errors
  }
}

export function recordProgressEvent(
  stats: MatchStats,
  event: { millsAdded?: number; capturesAdded?: number; formedDoubleMill?: boolean }
): { stats: MatchStats; newlyUnlocked: AchievementId[] } {
  const next: MatchStats = {
    ...stats,
    totalMills: stats.totalMills + (event.millsAdded ?? 0),
    totalCaptures: stats.totalCaptures + (event.capturesAdded ?? 0),
    solvedPuzzleIds: [...stats.solvedPuzzleIds],
    unlockedAchievements: [...stats.unlockedAchievements],
    byDifficulty: {
      easy: { ...stats.byDifficulty.easy },
      medium: { ...stats.byDifficulty.medium },
      hard: { ...stats.byDifficulty.hard },
      impossible: { ...stats.byDifficulty.impossible },
    },
  };

  const newlyUnlocked = evaluateNewAchievements(next, PUZZLES.length, {
    formedDoubleMill: event.formedDoubleMill,
  });
  if (newlyUnlocked.length > 0) {
    next.unlockedAchievements.push(...newlyUnlocked);
  }
  persistStats(next);
  return { stats: next, newlyUnlocked };
}

export function recordPuzzleSolved(
  stats: MatchStats,
  puzzleId: string
): { stats: MatchStats; newlyUnlocked: AchievementId[] } {
  if (stats.solvedPuzzleIds.includes(puzzleId)) {
    return { stats, newlyUnlocked: [] };
  }
  const next: MatchStats = {
    ...stats,
    solvedPuzzleIds: [...stats.solvedPuzzleIds, puzzleId],
    unlockedAchievements: [...stats.unlockedAchievements],
    byDifficulty: {
      easy: { ...stats.byDifficulty.easy },
      medium: { ...stats.byDifficulty.medium },
      hard: { ...stats.byDifficulty.hard },
      impossible: { ...stats.byDifficulty.impossible },
    },
  };
  const newlyUnlocked = evaluateNewAchievements(next, PUZZLES.length);
  if (newlyUnlocked.length > 0) {
    next.unlockedAchievements.push(...newlyUnlocked);
  }
  persistStats(next);
  return { stats: next, newlyUnlocked };
}

export function recordMatchResult(
  stats: MatchStats,
  difficulty: Difficulty,
  outcome: 'win' | 'loss' | 'draw',
  cleanSweepWin = false
): { stats: MatchStats; newlyUnlocked: AchievementId[] } {
  const currentStreak = outcome === 'win' ? stats.currentStreak + 1 : outcome === 'loss' ? 0 : stats.currentStreak;
  const bestStreak = Math.max(stats.bestStreak, currentStreak);

  const next: MatchStats = {
    wins: stats.wins + (outcome === 'win' ? 1 : 0),
    losses: stats.losses + (outcome === 'loss' ? 1 : 0),
    draws: stats.draws + (outcome === 'draw' ? 1 : 0),
    currentStreak,
    bestStreak,
    totalMills: stats.totalMills,
    totalCaptures: stats.totalCaptures,
    solvedPuzzleIds: [...stats.solvedPuzzleIds],
    unlockedAchievements: [...stats.unlockedAchievements],
    byDifficulty: {
      easy: { ...stats.byDifficulty.easy },
      medium: { ...stats.byDifficulty.medium },
      hard: { ...stats.byDifficulty.hard },
      impossible: { ...stats.byDifficulty.impossible },
    },
  };
  const bucket = next.byDifficulty[difficulty];
  if (outcome === 'win') bucket.wins += 1;
  else if (outcome === 'loss') bucket.losses += 1;
  else bucket.draws += 1;

  const newlyUnlocked = evaluateNewAchievements(next, PUZZLES.length, {
    cleanSweepWin,
  });
  if (newlyUnlocked.length > 0) {
    next.unlockedAchievements.push(...newlyUnlocked);
  }

  persistStats(next);
  return { stats: next, newlyUnlocked };
}

export function clearStats(): MatchStats {
  try {
    localStorage.removeItem(STATS_KEY);
    localStorage.removeItem(LEGACY_STATS_KEY);
  } catch {
    // Ignore
  }
  return DEFAULT_STATS;
}

import { Difficulty, GameSettings, MatchStats } from './types';

const SETTINGS_KEY = 'nmm_settings_v1';
const STATS_KEY = 'nmm_stats_v1';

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
  theme: 'dark',
};

export const DEFAULT_STATS: MatchStats = {
  wins: 0,
  losses: 0,
  draws: 0,
  byDifficulty: {
    easy: { wins: 0, losses: 0, draws: 0 },
    medium: { wins: 0, losses: 0, draws: 0 },
    hard: { wins: 0, losses: 0, draws: 0 },
  },
};

export function loadSettings(): GameSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<GameSettings>;
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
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

export function loadStats(): MatchStats {
  try {
    const raw = localStorage.getItem(STATS_KEY);
    if (!raw) return DEFAULT_STATS;
    const parsed = JSON.parse(raw) as Partial<MatchStats>;
    return {
      wins: parsed.wins ?? 0,
      losses: parsed.losses ?? 0,
      draws: parsed.draws ?? 0,
      byDifficulty: {
        easy: parsed.byDifficulty?.easy ?? { wins: 0, losses: 0, draws: 0 },
        medium: parsed.byDifficulty?.medium ?? { wins: 0, losses: 0, draws: 0 },
        hard: parsed.byDifficulty?.hard ?? { wins: 0, losses: 0, draws: 0 },
      },
    };
  } catch {
    return DEFAULT_STATS;
  }
}

export function recordMatchResult(
  stats: MatchStats,
  difficulty: Difficulty,
  outcome: 'win' | 'loss' | 'draw'
): MatchStats {
  const next: MatchStats = {
    wins: stats.wins + (outcome === 'win' ? 1 : 0),
    losses: stats.losses + (outcome === 'loss' ? 1 : 0),
    draws: stats.draws + (outcome === 'draw' ? 1 : 0),
    byDifficulty: {
      easy: { ...stats.byDifficulty.easy },
      medium: { ...stats.byDifficulty.medium },
      hard: { ...stats.byDifficulty.hard },
    },
  };
  const bucket = next.byDifficulty[difficulty];
  if (outcome === 'win') bucket.wins += 1;
  else if (outcome === 'loss') bucket.losses += 1;
  else bucket.draws += 1;

  try {
    localStorage.setItem(STATS_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage errors
  }
  return next;
}

export function clearStats(): MatchStats {
  try {
    localStorage.removeItem(STATS_KEY);
  } catch {
    // Ignore
  }
  return DEFAULT_STATS;
}

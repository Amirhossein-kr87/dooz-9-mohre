import { AchievementId, MatchStats } from './types';

export interface AchievementDef {
  id: AchievementId;
  title: string;
  description: string;
  icon: 'mill' | 'double' | 'win' | 'streak' | 'hard' | 'impossible' | 'sweep' | 'puzzle';
}

export const ACHIEVEMENTS: readonly AchievementDef[] = [
  {
    id: 'first_mill',
    title: 'اولین دوز',
    description: 'برای نخستین بار ۳ مهره هم‌ردیف بچینید.',
    icon: 'mill',
  },
  {
    id: 'double_mill',
    title: 'دوز دوگانه',
    description: 'در یک حرکت دو خط دوز را هم‌زمان کامل کنید.',
    icon: 'double',
  },
  {
    id: 'first_win',
    title: 'اولین پیروزی',
    description: 'یک بازی مقابل هوش مصنوعی را با برد تمام کنید.',
    icon: 'win',
  },
  {
    id: 'win_streak_3',
    title: 'سه برد پیاپی',
    description: '۳ بازی متوالی مقابل هوش مصنوعی پیروز شوید.',
    icon: 'streak',
  },
  {
    id: 'beat_hard',
    title: 'استاد راهبرد',
    description: 'هوش مصنوعی سطح سخت را شکست دهید.',
    icon: 'hard',
  },
  {
    id: 'beat_impossible',
    title: 'افسانه قطار',
    description: 'هوش مصنوعی سطح غیرممکن را شکست دهید.',
    icon: 'impossible',
  },
  {
    id: 'clean_sweep',
    title: 'پیروزی بی‌نقص',
    description: 'مقابل هوش مصنوعی با حفظ حداقل ۷ مهره برنده شوید.',
    icon: 'sweep',
  },
  {
    id: 'puzzle_master',
    title: 'استاد معما',
    description: 'همه چالش‌های معمایی بازی را حل کنید.',
    icon: 'puzzle',
  },
];

export function evaluateNewAchievements(
  stats: MatchStats,
  totalPuzzles: number,
  extra?: {
    formedDoubleMill?: boolean;
    cleanSweepWin?: boolean;
  }
): AchievementId[] {
  const existing = new Set(stats.unlockedAchievements);
  const newly: AchievementId[] = [];

  const check = (id: AchievementId, condition: boolean) => {
    if (condition && !existing.has(id)) {
      newly.push(id);
      existing.add(id);
    }
  };

  check('first_mill', stats.totalMills >= 1);
  check('double_mill', Boolean(extra?.formedDoubleMill));
  check('first_win', stats.wins >= 1);
  check('win_streak_3', stats.bestStreak >= 3);
  check('beat_hard', stats.byDifficulty.hard.wins >= 1);
  check('beat_impossible', stats.byDifficulty.impossible.wins >= 1);
  check('clean_sweep', Boolean(extra?.cleanSweepWin));
  check('puzzle_master', stats.solvedPuzzleIds.length >= totalPuzzles);

  return newly;
}

export function getAchievementDef(id: AchievementId): AchievementDef {
  return ACHIEVEMENTS.find((a) => a.id === id) ?? ACHIEVEMENTS[0];
}

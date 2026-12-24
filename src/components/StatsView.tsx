import {
  Award,
  Crown,
  Flame,
  Puzzle,
  RotateCcw,
  ShieldCheck,
  Skull,
  Sparkles,
  Swords,
  Trophy,
} from 'lucide-react';
import { ACHIEVEMENTS, AchievementDef } from '../game/achievements';
import { Difficulty, MatchStats } from '../game/types';
import { getDifficultyLabel, toFaDigits } from '../utils/fa';

interface StatsViewProps {
  stats: MatchStats;
  onResetStats: () => void;
}

function renderAchievementIcon(icon: AchievementDef['icon'], unlocked: boolean) {
  const cls = `w-4 h-4 ${
    unlocked ? 'text-[#B87C24] dark:text-[#F0BA5A]' : 'text-[#9A9084] dark:text-[#665F57]'
  }`;
  switch (icon) {
    case 'mill':
      return <Sparkles className={cls} />;
    case 'double':
      return <Swords className={cls} />;
    case 'win':
      return <Trophy className={cls} />;
    case 'streak':
      return <Flame className={cls} />;
    case 'hard':
      return <Award className={cls} />;
    case 'impossible':
      return <Skull className={cls} />;
    case 'sweep':
      return <ShieldCheck className={cls} />;
    case 'puzzle':
      return <Puzzle className={cls} />;
    default:
      return <Crown className={cls} />;
  }
}

export function StatsView({ stats, onResetStats }: StatsViewProps) {
  const total = stats.wins + stats.losses + stats.draws;
  const winRate = total > 0 ? Math.round((stats.wins / total) * 100) : 0;
  const unlockedSet = new Set(stats.unlockedAchievements);
  const difficulties: Difficulty[] = ['easy', 'medium', 'hard', 'impossible'];

  return (
    <div className="space-y-4 text-right lg:max-h-[60dvh] lg:overflow-y-auto pl-0.5">
      {/* Summary Header */}
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-lg font-bold text-[#1F1B17] dark:text-[#F3EFE7]">
          آمار و نشان‌ها
        </h2>
        <button
          type="button"
          onClick={onResetStats}
          className="inline-flex items-center gap-1 text-xs text-[#6B6257] hover:text-[#C23B2F] dark:text-[#9A9084] dark:hover:text-[#EE7367] transition-colors"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>بازنشانی</span>
        </button>
      </div>

      {/* Top KPIs */}
      <div className="grid grid-cols-3 gap-2 tabular-nums text-center">
        <div className="py-3 px-2 rounded-xl bg-[#EAE5DC]/75 dark:bg-[#23201D]">
          <div className="text-2xl font-bold text-[#236B42] dark:text-[#7ED9A4]">
            {toFaDigits(stats.wins)}
          </div>
          <div className="text-[11px] text-[#6B6257] dark:text-[#9A9084] mt-0.5">برد</div>
        </div>
        <div className="py-3 px-2 rounded-xl bg-[#EAE5DC]/75 dark:bg-[#23201D]">
          <div className="text-2xl font-bold text-[#B42F24] dark:text-[#F48A80]">
            {toFaDigits(stats.losses)}
          </div>
          <div className="text-[11px] text-[#6B6257] dark:text-[#9A9084] mt-0.5">باخت</div>
        </div>
        <div className="py-3 px-2 rounded-xl bg-[#EAE5DC]/75 dark:bg-[#23201D]">
          <div className="text-2xl font-bold text-[#9A681C] dark:text-[#E5B057]">
            {toFaDigits(winRate)}٪
          </div>
          <div className="text-[11px] text-[#6B6257] dark:text-[#9A9084] mt-0.5">درصد برد</div>
        </div>
      </div>

      {/* Secondary unboxed metrics */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-[#6B6257] dark:text-[#A79E92] tabular-nums">
        <span>زنجیره فعلی: {toFaDigits(stats.currentStreak)}</span>
        <span aria-hidden="true">·</span>
        <span>بهترین زنجیره: {toFaDigits(stats.bestStreak)}</span>
        <span aria-hidden="true">·</span>
        <span>کل دوزها: {toFaDigits(stats.totalMills)}</span>
      </div>

      {/* Breakdown by difficulty */}
      <div className="space-y-1.5">
        <div className="text-xs font-semibold text-[#5A5045] dark:text-[#C5BCB0]">
          نتایج بر اساس سطح هوش مصنوعی
        </div>
        <div className="divide-y divide-[#261F18]/8 dark:divide-[#FFF8EC]/6 rounded-xl bg-[#EAE5DC]/60 dark:bg-[#22201D] overflow-hidden">
          {difficulties.map((d) => {
            const rec = stats.byDifficulty[d];
            return (
              <div
                key={d}
                className="flex items-center justify-between px-3.5 py-2 text-xs tabular-nums"
              >
                <span className="font-medium text-[#1F1B17] dark:text-[#F3EFE7]">
                  {getDifficultyLabel(d)}
                </span>
                <div className="flex items-center gap-2.5 text-[#6B6257] dark:text-[#A79E92]">
                  <span>{toFaDigits(rec.wins)} برد</span>
                  <span aria-hidden="true">·</span>
                  <span>{toFaDigits(rec.losses)} باخت</span>
                  <span aria-hidden="true">·</span>
                  <span>{toFaDigits(rec.draws)} مساوی</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Achievements */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-[#5A5045] dark:text-[#C5BCB0]">
            دستاوردها
          </span>
          <span className="tabular-nums text-[#6B6257] dark:text-[#9A9084]">
            {toFaDigits(unlockedSet.size)} از {toFaDigits(ACHIEVEMENTS.length)}
          </span>
        </div>
        <div className="grid grid-cols-1 gap-1.5">
          {ACHIEVEMENTS.map((a) => {
            const unlocked = unlockedSet.has(a.id);
            return (
              <div
                key={a.id}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-xl transition-opacity ${
                  unlocked
                    ? 'bg-[#D99A3B]/12 ring-1 ring-[#D99A3B]/35 dark:bg-[#D99A3B]/14'
                    : 'bg-[#EAE5DC]/45 dark:bg-[#201E1B] opacity-65'
                }`}
              >
                <span
                  className={`w-8 h-8 rounded-lg shrink-0 flex items-center justify-center ${
                    unlocked
                      ? 'bg-[#FAF8F4] dark:bg-[#2C261F]'
                      : 'bg-[#DED8CE] dark:bg-[#282521]'
                  }`}
                >
                  {renderAchievementIcon(a.icon, unlocked)}
                </span>
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-[#1F1B17] dark:text-[#F3EFE7] truncate">
                    {a.title}
                  </div>
                  <div className="text-[11px] text-[#6B6257] dark:text-[#9A9084] truncate">
                    {a.description}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

import { BookOpen, Moon, Play, Settings2, Sun, Volume2, VolumeX } from 'lucide-react';
import {
  BoardVariant,
  Difficulty,
  GameMode,
  GameSettings,
  MatchStats,
  Player,
  TurnTimerOption,
} from '../game/types';
import {
  getDifficultyHint,
  getDifficultyLabel,
  getPlayerColorName,
  toFaDigits,
} from '../utils/fa';
import { PieceTokenIcon } from './PieceTokenIcon';
import { PWAInstallButton } from './PWAInstallButton';

interface SetupPanelProps {
  settings: GameSettings;
  stats: MatchStats;
  onUpdateSettings: (patch: Partial<GameSettings>) => void;
  onStart: () => void;
  onOpenRules: () => void;
  onOpenSettings: () => void;
}

export function SetupPanel({
  settings,
  stats,
  onUpdateSettings,
  onStart,
  onOpenRules,
  onOpenSettings,
}: SetupPanelProps) {
  const modes: { id: GameMode; label: string }[] = [
    { id: 'ai', label: 'با هوش مصنوعی' },
    { id: 'pvp', label: 'دو نفره' },
  ];

  const difficulties: Difficulty[] = ['easy', 'medium', 'hard', 'impossible'];

  const variants: { id: BoardVariant; label: string }[] = [
    { id: 'classic', label: 'کلاسیک (۱۶)' },
    { id: 'diagonal', label: 'مورب (۲۰)' },
  ];

  const sides: { id: Player; label: string }[] = [
    { id: 'W', label: `${getPlayerColorName('W', settings.piecePalette)} (شروع)` },
    { id: 'B', label: `${getPlayerColorName('B', settings.piecePalette)} (دوم)` },
  ];

  const timers: { id: TurnTimerOption; label: string }[] = [
    { id: 0, label: 'آزاد' },
    { id: 15, label: '۱۵ث' },
    { id: 30, label: '۳۰ث' },
    { id: 60, label: '۶۰ث' },
  ];

  const totalGames = stats.wins + stats.losses + stats.draws;

  return (
    <div className="flex flex-col justify-between gap-4 text-right">
      <div className="space-y-4">
        {/* Title Lockup */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs font-medium text-[#9A681C] dark:text-[#DFAC55]">
              بازی فکری و راهبردی
            </span>
            <div className="flex items-center gap-0.5">
              <button
                type="button"
                onClick={() => onUpdateSettings({ soundEnabled: !settings.soundEnabled })}
                aria-label={settings.soundEnabled ? 'قطع صدا' : 'وصل صدا'}
                className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-xl text-[#5A5045] hover:text-[#1F1B17] hover:bg-[#261F18]/8 dark:text-[#B3AA9E] dark:hover:text-[#F3EFE7] dark:hover:bg-[#FFF8EC]/8 transition-colors"
              >
                {settings.soundEnabled ? (
                  <Volume2 className="w-4 h-4" />
                ) : (
                  <VolumeX className="w-4 h-4" />
                )}
              </button>
              <button
                type="button"
                onClick={() =>
                  onUpdateSettings({ theme: settings.theme === 'dark' ? 'light' : 'dark' })
                }
                aria-label={
                  settings.theme === 'dark' ? 'تغییر به پوسته روشن' : 'تغییر به پوسته تیره'
                }
                className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-xl text-[#5A5045] hover:text-[#1F1B17] hover:bg-[#261F18]/8 dark:text-[#B3AA9E] dark:hover:text-[#F3EFE7] dark:hover:bg-[#FFF8EC]/8 transition-colors"
              >
                {settings.theme === 'dark' ? (
                  <Sun className="w-4 h-4" />
                ) : (
                  <Moon className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>

          <h1 className="text-[28px] sm:text-[32px] font-bold leading-[1.2] tracking-tight text-[#1F1B17] dark:text-[#F3EFE7] whitespace-nowrap">
            سه به سه قطار
          </h1>
          <p className="text-xs sm:text-sm text-[#6B6257] dark:text-[#A79E92] leading-relaxed">
            سه مهره هم‌ردیف بچینید تا دوز بزنید و مهره حریف را حذف کنید.
          </p>
        </div>

        {/* Setup Controls */}
        <div className="space-y-3">
          {/* Mode */}
          <div className="space-y-1">
            <span className="text-[11px] font-medium text-[#5A5045] dark:text-[#B3AA9E]">
              حالت بازی
            </span>
            <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#EAE5DC] dark:bg-[#1E1C1A]">
              {modes.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onUpdateSettings({ mode: m.id })}
                  className={`px-3 py-2 text-xs font-medium rounded-lg transition-all whitespace-nowrap ${
                    settings.mode === m.id
                      ? 'bg-[#FAF8F4] text-[#1F1B17] shadow-sm dark:bg-[#302B26] dark:text-[#F3EFE7]'
                      : 'text-[#6B6257] hover:text-[#1F1B17] dark:text-[#9A9084] dark:hover:text-[#F3EFE7]'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          {/* 4 AI Difficulties including Impossible */}
          {settings.mode === 'ai' && (
            <div className="space-y-1">
              <span className="text-[11px] font-medium text-[#5A5045] dark:text-[#B3AA9E]">
                سطح هوش مصنوعی
              </span>
              <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-[#EAE5DC] dark:bg-[#1E1C1A]">
                {difficulties.map((d) => {
                  const active = settings.difficulty === d;
                  const isImp = d === 'impossible';
                  return (
                    <button
                      key={d}
                      type="button"
                      onClick={() => onUpdateSettings({ difficulty: d })}
                      className={`px-1 py-2 text-xs font-medium rounded-lg transition-all whitespace-nowrap flex flex-col items-center ${
                        active
                          ? isImp
                            ? 'bg-[#9E2E24] text-[#FFF8F6] shadow-sm'
                            : 'bg-[#FAF8F4] text-[#1F1B17] shadow-sm dark:bg-[#302B26] dark:text-[#F3EFE7]'
                          : isImp
                            ? 'text-[#A63A30] dark:text-[#EC7B70] hover:bg-[#9E2E24]/10'
                            : 'text-[#6B6257] hover:text-[#1F1B17] dark:text-[#9A9084] dark:hover:text-[#F3EFE7]'
                      }`}
                    >
                      <span>{getDifficultyLabel(d)}</span>
                      <span className="text-[9px] font-normal opacity-80">
                        {getDifficultyHint(d)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Side selection for vs AI */}
          {settings.mode === 'ai' && (
            <div className="space-y-1">
              <span className="text-[11px] font-medium text-[#5A5045] dark:text-[#B3AA9E]">
                رنگ مهره شما
              </span>
              <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#EAE5DC] dark:bg-[#1E1C1A]">
                {sides.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => onUpdateSettings({ humanSide: s.id })}
                    className={`px-2 py-2 text-xs font-medium rounded-lg transition-all whitespace-nowrap flex items-center justify-center gap-1.5 ${
                      settings.humanSide === s.id
                        ? 'bg-[#FAF8F4] text-[#1F1B17] shadow-sm dark:bg-[#302B26] dark:text-[#F3EFE7]'
                        : 'text-[#6B6257] hover:text-[#1F1B17] dark:text-[#9A9084] dark:hover:text-[#F3EFE7]'
                    }`}
                  >
                    <PieceTokenIcon
                      player={s.id}
                      size={16}
                      paletteId={settings.piecePalette}
                      shapeId={settings.pieceShape}
                    />
                    <span className="truncate">{s.label}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Board Variant + Turn Timer side by side */}
          <div className="grid grid-cols-[1fr_1.45fr] gap-2.5">
            <div className="space-y-1">
              <span className="text-[11px] font-medium text-[#5A5045] dark:text-[#B3AA9E]">
                صفحه
              </span>
              <div className="grid grid-cols-2 gap-0.5 p-1 rounded-xl bg-[#EAE5DC] dark:bg-[#1E1C1A]">
                {variants.map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => onUpdateSettings({ boardVariant: v.id })}
                    className={`px-1 py-1.5 text-[11px] font-medium rounded-lg transition-all whitespace-nowrap ${
                      settings.boardVariant === v.id
                        ? 'bg-[#FAF8F4] text-[#1F1B17] shadow-sm dark:bg-[#302B26] dark:text-[#F3EFE7]'
                        : 'text-[#6B6257] hover:text-[#1F1B17] dark:text-[#9A9084] dark:hover:text-[#F3EFE7]'
                    }`}
                  >
                    {v.label.split(' ')[0]}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1">
              <span className="text-[11px] font-medium text-[#5A5045] dark:text-[#B3AA9E]">
                تایمر نوبت
              </span>
              <div className="grid grid-cols-4 gap-0.5 p-1 rounded-xl bg-[#EAE5DC] dark:bg-[#1E1C1A]">
                {timers.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => onUpdateSettings({ turnTimerSec: t.id })}
                    className={`px-0.5 py-1.5 text-[11px] font-medium rounded-lg transition-all whitespace-nowrap tabular-nums ${
                      settings.turnTimerSec === t.id
                        ? 'bg-[#FAF8F4] text-[#1F1B17] shadow-sm dark:bg-[#302B26] dark:text-[#F3EFE7]'
                        : 'text-[#6B6257] hover:text-[#1F1B17] dark:text-[#9A9084] dark:hover:text-[#F3EFE7]'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Primary Play Action */}
        <div className="space-y-2.5 pt-1">
          <button
            type="button"
            data-start="true"
            onClick={onStart}
            className="w-full py-3.5 px-6 rounded-xl bg-[#B87C24] hover:bg-[#A66E1D] active:scale-[0.99] text-[#FFFBF4] font-semibold text-sm flex items-center justify-center gap-2 shadow-sm transition-all whitespace-nowrap"
          >
            <Play className="w-4 h-4 fill-current rotate-180" />
            <span>شروع بازی</span>
          </button>

          <PWAInstallButton />

          <div className="flex items-center justify-center gap-5 text-xs text-[#6B6257] dark:text-[#A79E92]">
            <button
              type="button"
              onClick={onOpenRules}
              className="inline-flex items-center gap-1.5 hover:text-[#1F1B17] dark:hover:text-[#F3EFE7] transition-colors whitespace-nowrap"
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>قوانین بازی</span>
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={onOpenSettings}
              className="inline-flex items-center gap-1.5 hover:text-[#1F1B17] dark:hover:text-[#F3EFE7] transition-colors whitespace-nowrap"
            >
              <Settings2 className="w-3.5 h-3.5" />
              <span>همه تنظیمات</span>
            </button>
          </div>
        </div>
      </div>

      {/* Quiet local record summary */}
      <div className="pt-3 border-t border-[#261F18]/10 dark:border-[#FFF8EC]/8 flex items-center justify-between text-[11px] text-[#6B6257] dark:text-[#9A9084] tabular-nums">
        <span>
          {totalGames > 0
            ? `${toFaDigits(stats.wins)} برد · ${toFaDigits(stats.losses)} باخت · زنجیره ${toFaDigits(stats.currentStreak)}`
            : settings.flyingEnabled
              ? 'پرواز فعال است'
              : 'پرواز غیرفعال است'}
        </span>
        <span className="whitespace-nowrap">آفلاین</span>
      </div>
    </div>
  );
}

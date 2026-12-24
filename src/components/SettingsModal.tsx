import { Palette, RotateCcw, X } from 'lucide-react';
import { useEffect } from 'react';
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
  getDifficultyLabel,
  getPlayerColorName,
  toFaDigits,
} from '../utils/fa';
import { PWAInstallButton } from './PWAInstallButton';

interface SettingsModalProps {
  open: boolean;
  settings: GameSettings;
  stats: MatchStats;
  onUpdateSettings: (patch: Partial<GameSettings>, restartRequired?: boolean) => void;
  onOpenThemes: () => void;
  onResetStats: () => void;
  onClose: () => void;
}

interface ToggleRowProps {
  id: string;
  label: string;
  description: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}

function ToggleRow({ id, label, description, checked, onChange }: ToggleRowProps) {
  return (
    <div className="flex items-start justify-between gap-4 py-3">
      <div className="space-y-0.5 text-right">
        <label
          htmlFor={id}
          className="text-sm font-medium text-[#1F1B17] dark:text-[#F3EFE7] cursor-pointer"
        >
          {label}
        </label>
        <p className="text-xs text-[#6B6257] dark:text-[#9A9084]">{description}</p>
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        dir="ltr"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative shrink-0 w-10 h-6 rounded-full transition-colors duration-200 ${
          checked ? 'bg-[#B87C24]' : 'bg-[#CFC8BC] dark:bg-[#3A3530]'
        }`}
      >
        <span
          className={`block w-4 h-4 rounded-full bg-white shadow-sm transition-transform duration-200 ${
            checked ? 'translate-x-5' : 'translate-x-1'
          }`}
        />
      </button>
    </div>
  );
}

export function SettingsModal({
  open,
  settings,
  stats,
  onUpdateSettings,
  onOpenThemes,
  onResetStats,
  onClose,
}: SettingsModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const modes: { id: GameMode; label: string }[] = [
    { id: 'ai', label: 'با هوش مصنوعی' },
    { id: 'pvp', label: 'دو نفره' },
  ];
  const difficulties: Difficulty[] = ['easy', 'medium', 'hard', 'impossible'];
  const variants: { id: BoardVariant; label: string }[] = [
    { id: 'classic', label: 'کلاسیک (۱۶ دوز)' },
    { id: 'diagonal', label: 'مورب (۲۰ دوز)' },
  ];
  const sides: { id: Player; label: string }[] = [
    { id: 'W', label: `${getPlayerColorName('W', settings.piecePalette)} (شروع)` },
    { id: 'B', label: `${getPlayerColorName('B', settings.piecePalette)} (دوم)` },
  ];
  const timers: { id: TurnTimerOption; label: string }[] = [
    { id: 0, label: 'آزاد' },
    { id: 15, label: '۱۵ ثانیه' },
    { id: 30, label: '۳۰ ثانیه' },
    { id: 60, label: '۶۰ ثانیه' },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-black/55"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md max-h-[86dvh] flex flex-col rounded-t-3xl sm:rounded-2xl bg-[#FAF8F4] text-[#1F1B17] dark:bg-[#1E1C1A] dark:text-[#F3EFE7] shadow-2xl ring-1 ring-[#261F18]/12 dark:ring-[#FFF8EC]/10 text-right animate-sheet-enter sm:animate-modal-enter"
      >
        <div className="sm:hidden w-10 h-1.5 rounded-full bg-[#CFC8BC] dark:bg-[#3A3530] mx-auto mt-2.5" />
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#261F18]/10 dark:border-[#FFF8EC]/8">
          <h2 id="settings-modal-title" className="text-lg font-bold tracking-tight">
            تنظیمات
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="بستن تنظیمات"
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-[#6B6257] hover:text-[#1F1B17] hover:bg-[#261F18]/8 dark:text-[#A79E92] dark:hover:text-[#F3EFE7] dark:hover:bg-[#FFF8EC]/8 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="overflow-y-auto px-5 py-4 space-y-5">
          {/* Quick link to Theme Studio */}
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenThemes();
            }}
            className="w-full flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-[#D99A3B]/12 hover:bg-[#D99A3B]/18 ring-1 ring-[#D99A3B]/35 text-sm font-semibold text-[#8C5B12] dark:text-[#F0BA5A] transition-colors"
          >
            <span className="flex items-center gap-2">
              <Palette className="w-4 h-4" />
              <span>انتخاب تم صفحه، رنگ و شکل مهره‌ها</span>
            </span>
          </button>

          {/* Match Setup */}
          <div className="space-y-3">
            <div className="space-y-1.5">
              <span className="text-xs font-medium text-[#6B6257] dark:text-[#A79E92]">
                حالت بازی
              </span>
              <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[#EAE5DC] dark:bg-[#272420]">
                {modes.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => onUpdateSettings({ mode: m.id })}
                    className={`py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      settings.mode === m.id
                        ? 'bg-[#FAF8F4] text-[#1F1B17] shadow-sm dark:bg-[#38322C] dark:text-[#F3EFE7]'
                        : 'text-[#6B6257] hover:text-[#1F1B17] dark:text-[#9A9084] dark:hover:text-[#F3EFE7]'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            {settings.mode === 'ai' ? (
              <>
                <div className="space-y-1.5">
                  <span className="text-xs font-medium text-[#6B6257] dark:text-[#A79E92]">
                    سطح هوش مصنوعی
                  </span>
                  <div className="grid grid-cols-4 gap-1 p-1 rounded-lg bg-[#EAE5DC] dark:bg-[#272420]">
                    {difficulties.map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => onUpdateSettings({ difficulty: d })}
                        className={`py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                          settings.difficulty === d
                            ? d === 'impossible'
                              ? 'bg-[#9E2E24] text-[#FFF8F6] shadow-sm'
                              : 'bg-[#FAF8F4] text-[#1F1B17] shadow-sm dark:bg-[#38322C] dark:text-[#F3EFE7]'
                            : 'text-[#6B6257] hover:text-[#1F1B17] dark:text-[#9A9084] dark:hover:text-[#F3EFE7]'
                        }`}
                      >
                        {getDifficultyLabel(d)}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <span className="text-xs font-medium text-[#6B6257] dark:text-[#A79E92]">
                    رنگ مهره شما (شروع بازی جدید)
                  </span>
                  <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[#EAE5DC] dark:bg-[#272420]">
                    {sides.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => onUpdateSettings({ humanSide: s.id }, true)}
                        className={`py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                          settings.humanSide === s.id
                            ? 'bg-[#FAF8F4] text-[#1F1B17] shadow-sm dark:bg-[#38322C] dark:text-[#F3EFE7]'
                            : 'text-[#6B6257] hover:text-[#1F1B17] dark:text-[#9A9084] dark:hover:text-[#F3EFE7]'
                        }`}
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                </div>
              </>
            ) : (
              <div className="grid grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <label
                    htmlFor="player-w-name"
                    className="text-xs font-medium text-[#6B6257] dark:text-[#A79E92]"
                  >
                    نام {getPlayerColorName('W', settings.piecePalette)}
                  </label>
                  <input
                    id="player-w-name"
                    type="text"
                    maxLength={18}
                    value={settings.playerNames.W}
                    onChange={(e) =>
                      onUpdateSettings({
                        playerNames: { ...settings.playerNames, W: e.target.value },
                      })
                    }
                    className="w-full px-3 py-2 rounded-lg text-xs bg-[#EAE5DC] dark:bg-[#272420] text-[#1F1B17] dark:text-[#F3EFE7] focus:outline-none focus:ring-2 focus:ring-[#B87C24]"
                  />
                </div>
                <div className="space-y-1">
                  <label
                    htmlFor="player-b-name"
                    className="text-xs font-medium text-[#6B6257] dark:text-[#A79E92]"
                  >
                    نام {getPlayerColorName('B', settings.piecePalette)}
                  </label>
                  <input
                    id="player-b-name"
                    type="text"
                    maxLength={18}
                    value={settings.playerNames.B}
                    onChange={(e) =>
                      onUpdateSettings({
                        playerNames: { ...settings.playerNames, B: e.target.value },
                      })
                    }
                    className="w-full px-3 py-2 rounded-lg text-xs bg-[#EAE5DC] dark:bg-[#272420] text-[#1F1B17] dark:text-[#F3EFE7] focus:outline-none focus:ring-2 focus:ring-[#B87C24]"
                  />
                </div>
              </div>
            )}

            <div className="space-y-1.5">
              <span className="text-xs font-medium text-[#6B6257] dark:text-[#A79E92]">
                نوع صفحه بازی (شروع بازی جدید)
              </span>
              <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[#EAE5DC] dark:bg-[#272420]">
                {variants.map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => onUpdateSettings({ boardVariant: v.id }, true)}
                    className={`py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      settings.boardVariant === v.id
                        ? 'bg-[#FAF8F4] text-[#1F1B17] shadow-sm dark:bg-[#38322C] dark:text-[#F3EFE7]'
                        : 'text-[#6B6257] hover:text-[#1F1B17] dark:text-[#9A9084] dark:hover:text-[#F3EFE7]'
                    }`}
                  >
                    {v.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="text-xs font-medium text-[#6B6257] dark:text-[#A79E92]">
                تایمر هر نوبت
              </span>
              <div className="grid grid-cols-4 gap-1 p-1 rounded-lg bg-[#EAE5DC] dark:bg-[#272420]">
                {timers.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => onUpdateSettings({ turnTimerSec: t.id })}
                    className={`py-1.5 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap tabular-nums ${
                      settings.turnTimerSec === t.id
                        ? 'bg-[#FAF8F4] text-[#1F1B17] shadow-sm dark:bg-[#38322C] dark:text-[#F3EFE7]'
                        : 'text-[#6B6257] hover:text-[#1F1B17] dark:text-[#9A9084] dark:hover:text-[#F3EFE7]'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Rules & Feedback Toggles */}
          <div className="divide-y divide-[#261F18]/8 dark:divide-[#FFF8EC]/7 border-t border-b border-[#261F18]/8 dark:border-[#FFF8EC]/7">
            <ToggleRow
              id="toggle-flying"
              label="قانون پرواز (۳ مهره)"
              description="اجازه پرش به هر تقاطع خالی وقتی تنها ۳ مهره باقی مانده باشد."
              checked={settings.flyingEnabled}
              onChange={(flyingEnabled) => onUpdateSettings({ flyingEnabled })}
            />
            <ToggleRow
              id="toggle-draw50"
              label="قانون تساوی ۵۰ حرکت"
              description="اعلام تساوی پس از ۵۰ حرکت متوالی بدون حذف مهره."
              checked={settings.draw50Enabled}
              onChange={(draw50Enabled) => onUpdateSettings({ draw50Enabled })}
            />
            <ToggleRow
              id="toggle-repetition"
              label="تساوی در تکرار سه‌باره"
              description="اعلام تساوی اگر یک وضعیت صفحه سه بار تکرار شود."
              checked={settings.repetitionDrawEnabled}
              onChange={(repetitionDrawEnabled) =>
                onUpdateSettings({ repetitionDrawEnabled })
              }
            />
            <ToggleRow
              id="toggle-coords"
              label="مختصات صفحه"
              description="نمایش حروف و اعداد راهنما روی قاب صفحه."
              checked={settings.showCoordinates}
              onChange={(showCoordinates) => onUpdateSettings({ showCoordinates })}
            />
            <ToggleRow
              id="toggle-sound"
              label="افکت‌های صوتی پویا"
              description="صدای چوب، کاشی یا مخمل هماهنگ با تم انتخابی شما."
              checked={settings.soundEnabled}
              onChange={(soundEnabled) => onUpdateSettings({ soundEnabled })}
            />
            <ToggleRow
              id="toggle-haptics"
              label="لرزش لمسی (ویبره)"
              description="بازخورد کوتاه لمسی روی گوشی هنگام دوز و حذف مهره."
              checked={settings.hapticsEnabled}
              onChange={(hapticsEnabled) => onUpdateSettings({ hapticsEnabled })}
            />
            <ToggleRow
              id="toggle-theme"
              label="پوسته تیره برنامه"
              description="تنظیم روشنایی پس‌زمینه و منوهای برنامه."
              checked={settings.theme === 'dark'}
              onChange={(isDark) =>
                onUpdateSettings({ theme: isDark ? 'dark' : 'light' })
              }
            />
          </div>

          {/* Local Record */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#6B6257] dark:text-[#A79E92]">
                خلاصه آمار (مقابل هوش مصنوعی)
              </span>
              <button
                type="button"
                onClick={onResetStats}
                className="inline-flex items-center gap-1 text-xs text-[#6B6257] hover:text-[#C23B2F] dark:text-[#9A9084] dark:hover:text-[#EE7367] transition-colors"
              >
                <RotateCcw className="w-3 h-3" />
                <span>بازنشانی</span>
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2 tabular-nums text-center">
              <div className="py-2 rounded-lg bg-[#EAE5DC]/75 dark:bg-[#262320]">
                <div className="text-base font-semibold">{toFaDigits(stats.wins)}</div>
                <div className="text-[11px] text-[#6B6257] dark:text-[#9A9084]">برد</div>
              </div>
              <div className="py-2 rounded-lg bg-[#EAE5DC]/75 dark:bg-[#262320]">
                <div className="text-base font-semibold">{toFaDigits(stats.losses)}</div>
                <div className="text-[11px] text-[#6B6257] dark:text-[#9A9084]">باخت</div>
              </div>
              <div className="py-2 rounded-lg bg-[#EAE5DC]/75 dark:bg-[#262320]">
                <div className="text-base font-semibold">{toFaDigits(stats.draws)}</div>
                <div className="text-[11px] text-[#6B6257] dark:text-[#9A9084]">مساوی</div>
              </div>
            </div>
          </div>
        </div>

        <div className="px-5 py-3.5 border-t border-[#261F18]/10 dark:border-[#FFF8EC]/8 flex items-center justify-between gap-3">
          <PWAInstallButton compact />
          <button
            type="button"
            onClick={onClose}
            className="mr-auto px-5 py-2.5 rounded-xl bg-[#B87C24] hover:bg-[#A66E1D] text-[#FFFBF4] text-sm font-medium transition-colors"
          >
            بستن
          </button>
        </div>
      </div>
    </div>
  );
}

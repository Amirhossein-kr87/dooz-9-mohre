import { RotateCcw, X } from 'lucide-react';
import { useEffect } from 'react';
import {
  BoardVariant,
  Difficulty,
  GameMode,
  GameSettings,
  MatchStats,
  Player,
} from '../game/types';
import { toFaDigits } from '../utils/fa';
import { PWAInstallButton } from './PWAInstallButton';

interface SettingsModalProps {
  open: boolean;
  settings: GameSettings;
  stats: MatchStats;
  onUpdateSettings: (patch: Partial<GameSettings>, restartRequired?: boolean) => void;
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
  const difficulties: { id: Difficulty; label: string }[] = [
    { id: 'easy', label: 'آسان' },
    { id: 'medium', label: 'متوسط' },
    { id: 'hard', label: 'سخت' },
  ];
  const variants: { id: BoardVariant; label: string }[] = [
    { id: 'classic', label: 'کلاسیک (۱۶ دوز)' },
    { id: 'diagonal', label: 'مورب (۲۰ دوز)' },
  ];
  const sides: { id: Player; label: string }[] = [
    { id: 'W', label: 'عاجی (شروع)' },
    { id: 'B', label: 'تیره (دوم)' },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md max-h-[86vh] flex flex-col rounded-2xl bg-[#FAF8F4] text-[#1F1B17] dark:bg-[#1E1C1A] dark:text-[#F3EFE7] shadow-2xl ring-1 ring-[#261F18]/12 dark:ring-[#FFF8EC]/10 text-right animate-modal-enter"
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#261F18]/10 dark:border-[#FFF8EC]/8">
          <h2 id="settings-modal-title" className="text-xl font-bold tracking-tight">
            تنظیمات
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="بستن تنظیمات"
            className="p-2 rounded-lg text-[#6B6257] hover:text-[#1F1B17] hover:bg-[#261F18]/8 dark:text-[#A79E92] dark:hover:text-[#F3EFE7] dark:hover:bg-[#FFF8EC]/8 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="overflow-y-auto px-6 py-4 space-y-5">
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
                    className={`py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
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

            {settings.mode === 'ai' && (
              <>
                <div className="space-y-1.5">
                  <span className="text-xs font-medium text-[#6B6257] dark:text-[#A79E92]">
                    سطح هوش مصنوعی
                  </span>
                  <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-[#EAE5DC] dark:bg-[#272420]">
                    {difficulties.map((d) => (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => onUpdateSettings({ difficulty: d.id })}
                        className={`py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                          settings.difficulty === d.id
                            ? 'bg-[#FAF8F4] text-[#1F1B17] shadow-sm dark:bg-[#38322C] dark:text-[#F3EFE7]'
                            : 'text-[#6B6257] hover:text-[#1F1B17] dark:text-[#9A9084] dark:hover:text-[#F3EFE7]'
                        }`}
                      >
                        {d.label}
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
                        className={`py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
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
                    className={`py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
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
          </div>

          {/* Rules Toggles */}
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
              description="نمایش حروف و اعداد راهنما روی قاب چوبی صفحه."
              checked={settings.showCoordinates}
              onChange={(showCoordinates) => onUpdateSettings({ showCoordinates })}
            />
            <ToggleRow
              id="toggle-sound"
              label="جلوه‌های صوتی چوبی"
              description="صدای قرار دادن، لغزش، حذف مهره و زنگ دوز."
              checked={settings.soundEnabled}
              onChange={(soundEnabled) => onUpdateSettings({ soundEnabled })}
            />
            <ToggleRow
              id="toggle-theme"
              label="پوسته تیره"
              description="چوب گردو و خاکستری زغالی (در حالت خاموش: چوب روشن و سنگ کرم)."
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
                آمار بازی‌ها (مقابل هوش مصنوعی)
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

        <div className="px-6 py-4 border-t border-[#261F18]/10 dark:border-[#FFF8EC]/8 flex items-center justify-between gap-3">
          <PWAInstallButton compact />
          <button
            type="button"
            onClick={onClose}
            className="mr-auto px-5 py-2 rounded-lg bg-[#B87C24] hover:bg-[#A66E1D] text-[#FFFBF4] text-sm font-medium transition-colors"
          >
            بستن
          </button>
        </div>
      </div>
    </div>
  );
}

import { PieceTokenIcon } from './PieceTokenIcon';
import { PIECES_PER_PLAYER, Player } from '../game/types';
import { toFaDigits } from '../utils/fa';

interface PlayerCardProps {
  player: Player;
  name: string;
  subtitle: string;
  unplaced: number;
  onBoard: number;
  captured: number;
  isActive: boolean;
  isThinking: boolean;
  isCaptureMode: boolean;
  isFlying: boolean;
  compact?: boolean;
}

export function PlayerCard({
  player,
  name,
  subtitle,
  unplaced,
  onBoard,
  captured,
  isActive,
  isThinking,
  isCaptureMode,
  isFlying,
  compact = false,
}: PlayerCardProps) {
  const statusText = isThinking
    ? 'در حال فکر…'
    : isActive && isCaptureMode
      ? 'حذف مهره'
      : isActive && isFlying
        ? 'نوبت پرواز'
        : isActive
          ? 'نوبت بازی'
          : '';

  return (
    <div
      className={`rounded-xl transition-colors duration-200 ${
        compact ? 'px-3 py-2.5' : 'px-4 py-3.5'
      } ${
        isActive
          ? isCaptureMode
            ? 'bg-[#D64B3E]/12 ring-1 ring-[#D64B3E]/55 dark:bg-[#D64B3E]/16'
            : 'bg-[#FAF8F4] ring-1 ring-[#D99A3B]/60 shadow-sm dark:bg-[#23201D] dark:ring-[#D99A3B]/55'
          : 'bg-[#EAE5DC]/75 ring-1 ring-[#261F18]/8 dark:bg-[#1C1A18] dark:ring-[#FFF8EC]/7'
      }`}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <PieceTokenIcon player={player} size={compact ? 26 : 30} className="shrink-0" />
          <div className="min-w-0 text-right">
            <div className="flex items-center gap-2">
              <span
                className={`font-semibold truncate text-[#1F1B17] dark:text-[#F3EFE7] ${
                  compact ? 'text-sm' : 'text-[15px]'
                }`}
              >
                {name}
              </span>
              {isThinking && (
                <span className="inline-flex items-center gap-1" aria-label="هوش مصنوعی در حال فکر است">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#D99A3B] animate-thinking-dot" />
                  <span
                    className="w-1.5 h-1.5 rounded-full bg-[#D99A3B] animate-thinking-dot"
                    style={{ animationDelay: '160ms' }}
                  />
                  <span
                    className="w-1.5 h-1.5 rounded-full bg-[#D99A3B] animate-thinking-dot"
                    style={{ animationDelay: '320ms' }}
                  />
                </span>
              )}
            </div>
            <div className="flex items-center gap-1.5 text-xs text-[#6B6257] dark:text-[#A79E92] truncate">
              <span>{subtitle}</span>
              {statusText && (
                <>
                  <span aria-hidden="true">·</span>
                  <span
                    className={
                      isCaptureMode && isActive
                        ? 'text-[#C23B2F] dark:text-[#EE7367] font-medium'
                        : 'text-[#9F6A1B] dark:text-[#E5B057] font-medium'
                    }
                  >
                    {statusText}
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Numeric summary (Persian tabular numerals) */}
        <div className="flex items-center gap-3 shrink-0 tabular-nums">
          <div className="text-center min-w-[34px]">
            <div className="text-sm font-semibold text-[#1F1B17] dark:text-[#F3EFE7] leading-tight">
              {toFaDigits(onBoard)}
            </div>
            <div className="text-[10px] text-[#6B6257] dark:text-[#9A9084] leading-tight">
              روی صفحه
            </div>
          </div>
          <div className="h-5 w-px bg-[#261F18]/12 dark:bg-[#FFF8EC]/10" aria-hidden="true" />
          <div className="text-center min-w-[34px]">
            <div className="text-sm font-semibold text-[#1F1B17] dark:text-[#F3EFE7] leading-tight">
              {toFaDigits(captured)}
            </div>
            <div className="text-[10px] text-[#6B6257] dark:text-[#9A9084] leading-tight">
              گرفته‌شده
            </div>
          </div>
        </div>
      </div>

      {/* Visual reserve stack of unplaced pieces */}
      {(unplaced > 0 || !compact) && (
        <div className={`flex items-center justify-between gap-2 ${compact ? 'mt-2' : 'mt-3'}`}>
          <div
            className="flex items-center gap-1"
            aria-label={`${toFaDigits(unplaced)} مهره باقی‌مانده در دست`}
          >
            {Array.from({ length: PIECES_PER_PLAYER }, (_, idx) => {
              const filled = idx < unplaced;
              return (
                <span
                  key={idx}
                  className={`rounded-full transition-all duration-200 ${
                    compact ? 'w-3 h-3' : 'w-3.5 h-3.5'
                  } ${
                    filled
                      ? player === 'W'
                        ? 'bg-[#F5EFE2] ring-1 ring-[#B8AA90] shadow-[inset_0_-1px_1px_rgba(0,0,0,0.12)]'
                        : 'bg-[#362E29] ring-[1.5px] ring-[#B5916D] shadow-[inset_0_1px_1px_rgba(255,235,205,0.18)]'
                      : 'bg-[#261F18]/8 dark:bg-[#FFF8EC]/7 ring-1 ring-inset ring-[#261F18]/12 dark:ring-[#FFF8EC]/10'
                  }`}
                />
              );
            })}
          </div>
          <span className="text-[11px] tabular-nums text-[#6B6257] dark:text-[#9A9084] whitespace-nowrap">
            {unplaced > 0 ? `${toFaDigits(unplaced)} مهره در دست` : 'همه چیده شد'}
          </span>
        </div>
      )}
    </div>
  );
}

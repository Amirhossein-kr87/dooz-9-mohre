import { PieceTokenIcon } from './PieceTokenIcon';
import { getPiecePalette } from '../game/themes';
import {
  PiecePaletteId,
  PieceShapeId,
  PIECES_PER_PLAYER,
  Player,
} from '../game/types';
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
  paletteId?: PiecePaletteId;
  shapeId?: PieceShapeId;
  timerRemainingSec?: number | null;
  timerTotalSec?: number;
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
  paletteId = 'classic',
  shapeId = 'lathe',
  timerRemainingSec = null,
  timerTotalSec = 0,
  compact = false,
}: PlayerCardProps) {
  const colors = getPiecePalette(paletteId)[player];

  const statusText = isThinking
    ? 'در حال فکر…'
    : isActive && isCaptureMode
      ? 'حذف مهره'
      : isActive && isFlying
        ? 'نوبت پرواز'
        : isActive
          ? 'نوبت بازی'
          : '';

  const showTimer = isActive && timerTotalSec > 0 && timerRemainingSec !== null;
  const timerPct = showTimer
    ? Math.max(0, Math.min(100, (timerRemainingSec / timerTotalSec) * 100))
    : 0;
  const timerLow = showTimer && timerRemainingSec <= 5;

  return (
    <div
      className={`rounded-xl overflow-hidden transition-colors duration-200 ${
        isActive
          ? isCaptureMode
            ? 'bg-[#D64B3E]/12 ring-1 ring-[#D64B3E]/55 dark:bg-[#D64B3E]/16'
            : 'bg-[#FAF8F4] ring-1 ring-[#D99A3B]/65 shadow-sm dark:bg-[#23201D] dark:ring-[#D99A3B]/55'
          : 'bg-[#EAE5DC]/75 ring-1 ring-[#261F18]/8 dark:bg-[#1C1A18] dark:ring-[#FFF8EC]/7'
      }`}
    >
      <div className={compact ? 'px-3 py-2' : 'px-4 py-3.5'}>
        <div className="flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <PieceTokenIcon
              player={player}
              size={compact ? 26 : 30}
              paletteId={paletteId}
              shapeId={shapeId}
              className="shrink-0"
            />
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
                  <span
                    className="inline-flex items-center gap-1"
                    aria-label="هوش مصنوعی در حال فکر است"
                  >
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

          <div className="flex items-center gap-2.5 shrink-0 tabular-nums">
            {showTimer && (
              <div
                className={`text-sm font-bold min-w-[26px] text-center ${
                  timerLow
                    ? 'text-[#C23B2F] dark:text-[#F48A80]'
                    : 'text-[#9F6A1B] dark:text-[#E5B057]'
                }`}
                aria-label={`${toFaDigits(Math.ceil(timerRemainingSec))} ثانیه باقی‌مانده`}
              >
                {toFaDigits(Math.ceil(timerRemainingSec))}
              </div>
            )}
            <div className="text-center min-w-[32px]">
              <div className="text-sm font-semibold text-[#1F1B17] dark:text-[#F3EFE7] leading-tight">
                {toFaDigits(onBoard)}
              </div>
              <div className="text-[10px] text-[#6B6257] dark:text-[#9A9084] leading-tight">
                روی صفحه
              </div>
            </div>
            <div
              className="h-5 w-px bg-[#261F18]/12 dark:bg-[#FFF8EC]/10"
              aria-hidden="true"
            />
            <div className="text-center min-w-[32px]">
              <div className="text-sm font-semibold text-[#1F1B17] dark:text-[#F3EFE7] leading-tight">
                {toFaDigits(captured)}
              </div>
              <div className="text-[10px] text-[#6B6257] dark:text-[#9A9084] leading-tight">
                گرفته
              </div>
            </div>
          </div>
        </div>

        {(unplaced > 0 || !compact) && (
          <div className={`flex items-center justify-between gap-2 ${compact ? 'mt-1.5' : 'mt-3'}`}>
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
                      compact ? 'w-2.5 h-2.5' : 'w-3.5 h-3.5'
                    }`}
                    style={
                      filled
                        ? {
                            background: colors.faceMid,
                            boxShadow: `inset 0 0 0 1.4px ${colors.rimTop}`,
                          }
                        : {
                            background: 'rgba(128,118,105,0.16)',
                            boxShadow: 'inset 0 0 0 1px rgba(128,118,105,0.2)',
                          }
                    }
                  />
                );
              })}
            </div>
            <span className="text-[11px] tabular-nums text-[#6B6257] dark:text-[#9A9084] whitespace-nowrap">
              {unplaced > 0 ? `${toFaDigits(unplaced)} در دست` : 'همه چیده شد'}
            </span>
          </div>
        )}
      </div>

      {/* Integrated slim turn countdown bar */}
      {showTimer && (
        <div className="h-1 w-full bg-[#261F18]/10 dark:bg-[#FFF8EC]/8">
          <div
            className={`h-full transition-all duration-200 ease-linear ${
              timerLow ? 'bg-[#D64B3E]' : 'bg-[#D99A3B]'
            }`}
            style={{ width: `${timerPct}%` }}
          />
        </div>
      )}
    </div>
  );
}

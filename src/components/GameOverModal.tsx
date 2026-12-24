import { Eye, Handshake, Home, Play, Trophy } from 'lucide-react';
import { GameSettings, GameState, Player } from '../game/types';
import {
  formatFaDuration,
  getDifficultyLabel,
  getPlayerColorName,
  toFaDigits,
} from '../utils/fa';
import { PieceTokenIcon } from './PieceTokenIcon';

interface GameOverModalProps {
  open: boolean;
  state: GameState;
  settings: GameSettings;
  streak: number;
  onPlayAgain: () => void;
  onInspectBoard: () => void;
  onGoHome: () => void;
}

export function GameOverModal({
  open,
  state,
  settings,
  streak,
  onPlayAgain,
  onInspectBoard,
  onGoHome,
}: GameOverModalProps) {
  if (!open || state.winner === null) return null;

  const isDraw = state.winner === 'DRAW';
  const winnerPlayer: Player | null = state.winner === 'DRAW' ? null : state.winner;
  const isVsAI = settings.mode === 'ai';
  const humanWon = isVsAI && winnerPlayer === settings.humanSide;

  const winnerName = isDraw
    ? 'بازی مساوی شد'
    : isVsAI
      ? humanWon
        ? 'پیروز شدید!'
        : 'هوش مصنوعی برد'
      : `${settings.playerNames[winnerPlayer!]} برنده شد`;

  const reasonLabel =
    state.winReason === 'PIECES'
      ? 'مهره‌های حریف به ۲ عدد کاهش یافت'
      : state.winReason === 'BLOCKED'
        ? 'حریف هیچ حرکت مجازی نداشت'
        : state.winReason === 'DRAW_50'
          ? '۵۰ حرکت بدون حذف مهره انجام شد'
          : 'یک وضعیت صفحه سه بار تکرار شد';

  const durationMs = (state.finishedAt ?? Date.now()) - state.startedAt;
  const totalMills = state.millsFormed.W + state.millsFormed.B;
  const totalCaptures = state.captured.W + state.captured.B;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/58">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="gameover-title"
        className="w-full max-w-sm rounded-2xl bg-[#FAF8F4] text-[#1F1B17] dark:bg-[#1E1C1A] dark:text-[#F3EFE7] shadow-2xl ring-1 ring-[#261F18]/12 dark:ring-[#FFF8EC]/12 p-6 text-center space-y-5 animate-modal-enter"
      >
        <div className="flex flex-col items-center gap-3">
          {isDraw ? (
            <div className="w-12 h-12 rounded-full bg-[#EAE5DC] dark:bg-[#2B2723] flex items-center justify-center text-[#9A681C] dark:text-[#E2B059]">
              <Handshake className="w-6 h-6" />
            </div>
          ) : (
            <div className="flex items-center justify-center gap-2">
              <PieceTokenIcon
                player={winnerPlayer!}
                size={42}
                paletteId={settings.piecePalette}
                shapeId={settings.pieceShape}
              />
              <div className="w-10 h-10 rounded-full bg-[#D99A3B]/18 flex items-center justify-center text-[#B87C24] dark:text-[#F0BA5A]">
                <Trophy className="w-5 h-5" />
              </div>
            </div>
          )}

          <div className="space-y-1">
            <h2 id="gameover-title" className="text-3xl font-bold tracking-tight">
              {winnerName}
            </h2>
            <p className="text-sm text-[#6B6257] dark:text-[#A79E92]">
              {reasonLabel}
            </p>
            {isVsAI && (
              <p className="text-xs text-[#9A681C] dark:text-[#E5B057]">
                سطح {getDifficultyLabel(settings.difficulty)}
                {humanWon && streak > 1
                  ? ` · زنجیره ${toFaDigits(streak)} برد`
                  : winnerPlayer && !isVsAI
                    ? ` · ${getPlayerColorName(winnerPlayer, settings.piecePalette)}`
                    : ''}
              </p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2 tabular-nums">
          <div className="py-2.5 px-2 rounded-xl bg-[#EAE5DC]/75 dark:bg-[#262320]">
            <div className="text-lg font-semibold leading-tight">
              {toFaDigits(state.moveCount)}
            </div>
            <div className="text-[11px] text-[#6B6257] dark:text-[#9A9084]">حرکت</div>
          </div>
          <div className="py-2.5 px-2 rounded-xl bg-[#EAE5DC]/75 dark:bg-[#262320]">
            <div className="text-lg font-semibold leading-tight">
              {toFaDigits(totalCaptures)} / {toFaDigits(totalMills)}
            </div>
            <div className="text-[11px] text-[#6B6257] dark:text-[#9A9084]">حذف / دوز</div>
          </div>
          <div className="py-2.5 px-2 rounded-xl bg-[#EAE5DC]/75 dark:bg-[#262320]">
            <div className="text-lg font-semibold leading-tight" dir="ltr">
              {formatFaDuration(durationMs)}
            </div>
            <div className="text-[11px] text-[#6B6257] dark:text-[#9A9084]">زمان</div>
          </div>
        </div>

        <div className="space-y-2 pt-1">
          <button
            type="button"
            data-start="true"
            onClick={onPlayAgain}
            className="w-full py-3 px-5 rounded-xl bg-[#B87C24] hover:bg-[#A66E1D] text-[#FFFBF4] font-semibold text-sm flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
          >
            <Play className="w-4 h-4 fill-current rotate-180" />
            <span>بازی دوباره</span>
          </button>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onInspectBoard}
              className="py-2.5 px-3 rounded-xl text-[#5A5045] hover:text-[#1F1B17] hover:bg-[#261F18]/7 dark:text-[#B3AA9E] dark:hover:text-[#F3EFE7] dark:hover:bg-[#FFF8EC]/7 font-medium text-xs flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>مشاهده صفحه</span>
            </button>
            <button
              type="button"
              onClick={onGoHome}
              className="py-2.5 px-3 rounded-xl text-[#5A5045] hover:text-[#1F1B17] hover:bg-[#261F18]/7 dark:text-[#B3AA9E] dark:hover:text-[#F3EFE7] dark:hover:bg-[#FFF8EC]/7 font-medium text-xs flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <Home className="w-3.5 h-3.5" />
              <span>صفحه اصلی</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
